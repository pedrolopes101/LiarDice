import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { ANDROID_APK_URL } from '../links';

const DISMISSED_KEY = 'liardice:get-app-banner-dismissed';

type Device = 'android' | 'ios' | 'desktop';

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'android';
  // iPadOS reports itself as a Mac, but has a touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return 'desktop';
}

function isInstalledWebApp(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/**
 * Web only: points visitors to the Android app, or on iPhone explains how to
 * add the web app to the home screen. Hidden once dismissed or when the web
 * app is already installed.
 */
export function GetAppBanner() {
  const [visible, setVisible] = useState(false);
  const [device] = useState(detectDevice);

  useEffect(() => {
    if (isInstalledWebApp()) return;
    AsyncStorage.getItem(DISMISSED_KEY)
      .then((dismissed) => setVisible(dismissed !== 'true'))
      .catch(() => setVisible(true));
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    AsyncStorage.setItem(DISMISSED_KEY, 'true').catch(() => {});
  };

  return (
    <View style={styles.banner} accessibilityRole="summary">
      <View style={styles.text}>
        {device === 'ios' ? (
          <Text style={styles.message}>
            Install it: tap <Text style={styles.bold}>Share</Text> then <Text style={styles.bold}>Add to Home Screen</Text>.
          </Text>
        ) : (
          <Text style={styles.message}>
            {device === 'android'
              ? 'Get the Android app for the best experience.'
              : 'Playing on Android? Get the app, or open this page on your phone and add it to your home screen.'}
          </Text>
        )}
      </View>
      {device !== 'ios' && (
        <Pressable
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          onPress={() => Linking.openURL(ANDROID_APK_URL)}
          accessibilityRole="link"
          accessibilityLabel="Download the Android app"
        >
          <Text style={styles.buttonText}>Android app</Text>
        </Pressable>
      )}
      <Pressable onPress={dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss">
        <Text style={styles.close}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.25)',
    marginBottom: 12,
  },
  text: { flex: 1 },
  message: { color: '#fff', fontSize: 13, lineHeight: 18 },
  bold: { fontWeight: '700' },
  button: { backgroundColor: '#ffca28', borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10 },
  buttonText: { color: '#3e2700', fontSize: 13, fontWeight: '800' },
  close: { color: 'rgba(255,255,255,0.8)', fontSize: 16, paddingHorizontal: 2 },
  pressed: { opacity: 0.7 },
});
