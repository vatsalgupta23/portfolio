/**
 * Below this, even with DPR 1 and no shadows, the device can't run the scene
 * (software rendering). Well under the 45 fps degrade bound, so devices
 * capped at 30 fps (Low Power Mode, Energy Saver, 30 Hz displays) keep 3D.
 */
export const SLOW_FALLBACK_FPS = 24;

/**
 * After drei's PerformanceMonitor has already lowered quality, measures the
 * frame rate over whole windows of `windowMs`. A window averaging below
 * `minFps` reports "slow" (the caller falls back to the 2D site); a fast one
 * reports "ok" and the next window starts.
 *
 * Never judges a hidden tab (browsers throttle its rAF): `setHidden(true)`
 * pauses, and after `setHidden(false)` it waits `resumeMs` before measuring
 * again. A gap over `pauseMs` between frames (rAF stopped) also restarts the
 * window. `tick(now)` runs once per frame and never allocates.
 */
export function createSlowWatch({
  windowMs,
  minFps,
  pauseMs = 1000,
  resumeMs = 2000,
}: {
  windowMs: number;
  minFps: number;
  pauseMs?: number;
  resumeMs?: number;
}) {
  let start = -1;
  let last = -1;
  let frames = 0;
  let hidden = false;
  let resumeAt = -Infinity;

  const restart = (now: number) => {
    start = last = now;
    frames = 0;
  };

  return {
    setHidden(isHidden: boolean, now: number) {
      if (isHidden === hidden) return;
      hidden = isHidden;
      if (!isHidden) resumeAt = now + resumeMs;
      start = -1;
    },
    tick(now: number): "measuring" | "slow" | "ok" {
      if (hidden || now < resumeAt || start < 0 || now - last > pauseMs) {
        restart(now);
        if (hidden || now < resumeAt) start = -1;
        return "measuring";
      }
      last = now;
      frames++;
      const elapsed = now - start;
      if (elapsed < windowMs) return "measuring";
      const fps = (frames * 1000) / elapsed;
      restart(now);
      return fps < minFps ? "slow" : "ok";
    },
  };
}
