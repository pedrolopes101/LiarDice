// Native apps read the accelerometer without asking. Browsers differ: see
// motionPermission.web.ts.

/** Whether the user must grant motion access before shaking works. */
export function motionPermissionNeeded(): boolean {
  return false;
}

/** Asks for motion access. Must be called from a tap. Resolves to whether it was granted. */
export async function requestMotionPermission(): Promise<boolean> {
  return true;
}

/** Calls `callback` once, on the first motion event. Returns an unsubscribe function. */
export function onMotionEvent(_callback: () => void): () => void {
  return () => {};
}
