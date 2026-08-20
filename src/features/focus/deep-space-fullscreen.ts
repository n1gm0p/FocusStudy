/** Browser Fullscreen API helpers for Absolute Focus (Deep Space). */

export async function enterDeepSpaceFullscreen(): Promise<void> {
  if (typeof document === "undefined" || document.fullscreenElement) {
    return;
  }

  try {
    await document.documentElement.requestFullscreen();
  } catch {
    // Denied without a user gesture, or unsupported — CSS overlay still covers UI.
  }
}

export async function exitDeepSpaceFullscreen(): Promise<void> {
  if (typeof document === "undefined" || !document.fullscreenElement) {
    return;
  }

  try {
    await document.exitFullscreen();
  } catch {
    // Already left fullscreen.
  }
}
