import { useEffect, useRef } from 'react';

import { GRAVITY, SHAKE_COOLDOWN_MS } from './shakeConfig';

/**
 * Browser version of useShake, using `devicemotion` events (expo-sensors has no
 * web accelerometer). Needs HTTPS, and on iPhone a granted motion permission
 * (see src/motionPermission.web.ts).
 */
export function useShake(onShake: () => void, threshold: number, enabled = true) {
  const callback = useRef(onShake);
  callback.current = onShake;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;

    let lastShake = 0;
    const onMotion = (event: DeviceMotionEvent) => {
      const a = event.accelerationIncludingGravity;
      if (a?.x == null || a.y == null || a.z == null) return;
      const force = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z) / GRAVITY;
      const now = Date.now();
      if (force > threshold && now - lastShake > SHAKE_COOLDOWN_MS) {
        lastShake = now;
        callback.current();
      }
    };

    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [enabled, threshold]);
}
