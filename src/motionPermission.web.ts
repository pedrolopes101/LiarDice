// Safari on iPhone/iPad only sends motion events after the page asks
// DeviceMotionEvent.requestPermission() from a user tap. Chrome on Android also
// has that function but sends events without it, so the first motion event that
// arrives counts as permission (see onMotionEvent).

type MotionEventWithPermission = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

function motionEvent(): MotionEventWithPermission | undefined {
  return typeof DeviceMotionEvent === 'undefined' ? undefined : (DeviceMotionEvent as MotionEventWithPermission);
}

/** Whether the user may need to grant motion access before shaking works (touch devices only). */
export function motionPermissionNeeded(): boolean {
  return typeof motionEvent()?.requestPermission === 'function' && navigator.maxTouchPoints > 0;
}

/**
 * Calls `callback` once, on the first motion event with real readings (some
 * browsers fire an empty one as soon as a page listens). Returns an unsubscribe function.
 */
export function onMotionEvent(callback: () => void): () => void {
  const handler = (event: DeviceMotionEvent) => {
    if (event.accelerationIncludingGravity?.x == null) return;
    window.removeEventListener('devicemotion', handler);
    callback();
  };
  window.addEventListener('devicemotion', handler);
  return () => window.removeEventListener('devicemotion', handler);
}

/** Asks for motion access. Must be called from a tap. Resolves to whether it was granted. */
export async function requestMotionPermission(): Promise<boolean> {
  const request = motionEvent()?.requestPermission;
  if (typeof request !== 'function') return true;
  try {
    return (await request()) === 'granted';
  } catch {
    return false;
  }
}
