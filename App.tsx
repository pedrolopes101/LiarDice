import { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Haptics from 'expo-haptics';
import { useAudioPlayer } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cup } from './src/components/Cup';
import { DieView } from './src/components/DieView';
import { FaceCounts } from './src/components/FaceCounts';
import { GetAppBanner } from './src/components/GetAppBanner';
import { SettingsModal } from './src/components/SettingsModal';
import { useShake } from './src/hooks/useShake';
import { createDice, createDie, Die, MAX_DICE, MIN_DICE, rollAll } from './src/dice';
import { fitDice } from './src/layout';
import { motionPermissionNeeded, onMotionEvent, requestMotionPermission } from './src/motionPermission';
import { Settings, SHAKE_THRESHOLDS, usePersistedSettings } from './src/settings';

const ROLL_DURATION_MS = 600;

const isWeb = Platform.OS === 'web';
/** Content width cap, so a wide desktop browser still shows a phone-shaped layout. */
const MAX_WIDTH = 560;

export default function App() {
  const { settings, update } = usePersistedSettings();

  // Web: the service worker caches the app so it works offline once visited.
  useEffect(() => {
    if (isWeb && !__DEV__ && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.page}>
        {settings && <DiceScreen settings={settings} updateSettings={update} />}
      </View>
    </SafeAreaProvider>
  );
}

function KeepScreenAwake() {
  useKeepAwake();
  return null;
}

type DiceScreenProps = {
  settings: Settings;
  updateSettings: (changes: Partial<Settings>) => void;
};

function DiceScreen({ settings, updateSettings }: DiceScreenProps) {
  const insets = useSafeAreaInsets();
  /** Space available for the dice, measured once the board is laid out. */
  const [board, setBoard] = useState({ width: 0, height: 0 });
  const [dice, setDice] = useState<Die[]>(() => createDice(settings.diceCount));
  const [rolling, setRolling] = useState(false);
  const [locked, setLocked] = useState(false);
  /** The cup is over the dice (only with the "hide after roll" setting). */
  const [covered, setCovered] = useState(false);
  /** The player is holding the cup up to look underneath. */
  const [peeking, setPeeking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  /** Safari on iPhone only sends motion events after the user allows it from a tap. */
  const [motion, setMotion] = useState<'needed' | 'granted' | 'denied'>(() =>
    motionPermissionNeeded() ? 'needed' : 'granted',
  );
  const rollSound = useAudioPlayer(require('./assets/sounds/dice-roll.mp3'));
  const shuffleTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const { hideAfterRoll, vibration, sound } = settings;
  const showDice = !covered || peeking;
  const total = dice.reduce((sum, d) => sum + d.value, 0);
  // Biggest dice that fit the board's actual size, so they never spill over
  // other controls (e.g. in a phone browser with its address bar showing).
  const layout = fitDice(dice.length, board.width, board.height);
  const cupSize = Math.min(220, board.width * 0.8, board.height / 0.9);

  const onBoardLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBoard((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  };

  // Turning the cup off uncovers the dice straight away.
  useEffect(() => {
    if (!hideAfterRoll) setCovered(false);
  }, [hideAfterRoll]);

  const roll = useCallback(() => {
    if (rolling || locked) return;
    setRolling(true);
    setPeeking(false);
    if (hideAfterRoll) setCovered(true);
    if (vibration) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    // Rewind first so back-to-back rolls replay the sound from the start.
    if (sound) rollSound.seekTo(0).then(() => rollSound.play()).catch(() => {});

    // Flicker random faces while the dice spin, then settle on the final roll.
    shuffleTimer.current = setInterval(() => {
      setDice(rollAll);
    }, 80);

    setTimeout(() => {
      if (shuffleTimer.current) clearInterval(shuffleTimer.current);
      setDice(rollAll);
      setRolling(false);
      if (vibration) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }, ROLL_DURATION_MS);
  }, [rolling, locked, hideAfterRoll, vibration, sound, rollSound]);

  useEffect(() => () => {
    if (shuffleTimer.current) clearInterval(shuffleTimer.current);
  }, []);

  useShake(roll, SHAKE_THRESHOLDS[settings.shakeSensitivity], !settingsOpen && motion === 'granted');

  // Browsers that send motion events without asking (Chrome on Android) don't need the button.
  useEffect(() => {
    if (motion !== 'needed') return;
    return onMotionEvent(() => setMotion('granted'));
  }, [motion]);

  // Must run inside a tap handler: Safari ignores the request otherwise.
  const enableShake = () => {
    requestMotionPermission().then((granted) => setMotion(granted ? 'granted' : 'denied'));
  };

  const pressRoll = () => {
    if (motion === 'needed') enableShake();
    roll();
  };

  const tap = () => {
    if (vibration) Haptics.selectionAsync().catch(() => {});
  };

  const toggleLock = () => {
    tap();
    setLocked((l) => !l);
  };

  const toggleCover = () => {
    tap();
    setPeeking(false);
    setCovered((c) => !c);
  };

  const changeCount = (delta: 1 | -1) => {
    const count = Math.min(MAX_DICE, Math.max(MIN_DICE, dice.length + delta));
    if (count === dice.length) return;
    setDice((prev) => (delta > 0 ? [...prev, createDie()] : prev.slice(0, -1)));
    updateSettings({ diceCount: count });
  };

  const hint = locked
    ? 'Dice locked · Unlock to roll again'
    : covered
      ? 'Hold the cup to peek · Reveal to show everyone'
      : motion === 'granted'
        ? 'Shake the phone or press Roll'
        : 'Press Roll to roll the dice';

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
      {settings.keepAwake && <KeepScreenAwake />}
      {isWeb && <GetAppBanner />}

      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text style={styles.title}>LiarDice</Text>
        <Pressable
          style={({ pressed }) => [styles.headerSide, styles.gear, pressed && styles.pressed]}
          onPress={() => setSettingsOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          hitSlop={8}
        >
          <Text style={styles.gearText}>⚙️</Text>
        </Pressable>
      </View>

      <View style={styles.counter}>
        <CounterButton label="−" onPress={() => changeCount(-1)} disabled={rolling || locked || dice.length <= MIN_DICE} />
        <Text style={styles.count}>
          {dice.length} {dice.length === 1 ? 'die' : 'dice'}
        </Text>
        <CounterButton label="+" onPress={() => changeCount(1)} disabled={rolling || locked || dice.length >= MAX_DICE} />
      </View>

      {/* The board fills the free space and centers the dice in it. While
          covered, the whole board is the peek area. The dice and the cup both
          stay mounted and only switch visibility: in browsers a touch's release
          goes to the element first touched, so swapping it out mid-press would
          lose the release and leave the dice showing. */}
      <Pressable
        style={styles.board}
        onLayout={onBoardLayout}
        disabled={!covered || rolling}
        onPressIn={() => setPeeking(true)}
        onPressOut={() => setPeeking(false)}
        accessible={covered}
        accessibilityRole={covered ? 'button' : undefined}
        accessibilityLabel={covered ? 'Dice are hidden under the cup' : undefined}
        accessibilityHint={covered ? 'Press and hold to peek at your dice' : undefined}
      >
        <View
          style={[
            styles.diceRow,
            {
              gap: layout.gap,
              width: layout.columns * layout.size + (layout.columns - 1) * layout.gap,
            },
            !showDice && styles.invisible,
          ]}
          aria-hidden={!showDice}
        >
          {dice.map((d) => (
            <DieView key={d.id} value={d.value} locked={locked} rolling={rolling} size={layout.size} />
          ))}
        </View>
        {covered && (
          <View style={[styles.cupLayer, peeking && styles.invisible]}>
            <Cup rolling={rolling} size={cupSize} />
          </View>
        )}
      </Pressable>

      {hideAfterRoll && (
        <Pressable
          style={({ pressed }) => [styles.pill, pressed && styles.pressed, rolling && styles.disabled]}
          onPress={toggleCover}
          disabled={rolling}
          accessibilityRole="button"
        >
          <Text style={styles.pillText}>{covered ? '👁 Reveal' : '🎲 Cover'}</Text>
        </Pressable>
      )}

      <View style={styles.info}>
        {showDice && !rolling ? (
          <>
            <FaceCounts dice={dice} onesWild={settings.onesWild} />
            <Text style={styles.total}>Total: {total}</Text>
          </>
        ) : (
          <Text style={styles.total}>{rolling ? 'Rolling…' : 'Hidden'}</Text>
        )}
      </View>
      <Text style={styles.hint}>{hint}</Text>
      {motion === 'needed' && (
        <Pressable
          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
          onPress={enableShake}
          accessibilityRole="button"
        >
          <Text style={styles.pillText}>📳 Enable shake to roll</Text>
        </Pressable>
      )}

      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [
            styles.secondaryButton,
            locked && styles.lockActive,
            pressed && styles.pressed,
            rolling && styles.disabled,
          ]}
          onPress={toggleLock}
          disabled={rolling}
          accessibilityRole="button"
          accessibilityLabel={locked ? 'Unlock all dice' : 'Lock all dice'}
        >
          <Text style={[styles.secondaryText, locked && styles.lockActiveText]}>
            {locked ? '🔓 Unlock' : '🔒 Lock'}
          </Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [
            styles.rollButton,
            pressed && styles.pressed,
            (locked || rolling) && styles.disabled,
          ]}
          onPress={pressRoll}
          disabled={locked || rolling}
          accessibilityRole="button"
        >
          <Text style={styles.rollText}>{locked ? 'Locked' : 'Roll'}</Text>
        </Pressable>
      </View>

      <SettingsModal
        visible={settingsOpen}
        settings={settings}
        onChange={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </View>
  );
}

function CounterButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.counterButton, pressed && styles.pressed, disabled && styles.disabled]}
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'Add a die' : 'Remove a die'}
    >
      <Text style={styles.counterText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0b5d3b' },
  container: {
    flex: 1,
    // Keeps the layout phone-shaped in a wide desktop browser window.
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  header: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  headerSide: { width: 44, height: 44 },
  title: { flex: 1, textAlign: 'center', color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: 1 },
  gear: { alignItems: 'center', justifyContent: 'center' },
  gearText: { fontSize: 26 },
  counter: { flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 20 },
  counterButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterText: { color: '#fff', fontSize: 28, fontWeight: '700', lineHeight: 32 },
  count: { color: '#fff', fontSize: 20, fontWeight: '600', minWidth: 90, textAlign: 'center' },
  board: {
    flex: 1,
    // Lets the board shrink below its content on the web, so the dice get resized instead.
    minHeight: 0,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 16,
  },
  diceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  cupLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    // Touches go to the board underneath, which never changes during a press.
    pointerEvents: 'none',
  },
  invisible: { opacity: 0 },
  pill: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    marginBottom: 12,
  },
  pillText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  info: { minHeight: 90, alignItems: 'center', justifyContent: 'center', gap: 8 },
  total: { color: '#fff', fontSize: 22, fontWeight: '700' },
  hint: { color: 'rgba(255,255,255,0.7)', fontSize: 14, marginTop: 6, marginBottom: 20, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 12, width: '100%' },
  secondaryButton: {
    flex: 1,
    paddingVertical: 18,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
  },
  secondaryText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  lockActive: { backgroundColor: '#ffca28', borderColor: '#ffca28' },
  lockActiveText: { color: '#3e2700' },
  rollButton: {
    flex: 2,
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: '#ffca28',
    alignItems: 'center',
  },
  rollText: { color: '#3e2700', fontSize: 22, fontWeight: '800', textTransform: 'uppercase' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
