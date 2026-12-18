/**
 * After drei's PerformanceMonitor has already lowered quality (DPR 1, no
 * shadows), measures the frame rate over whole windows of `windowMs`. A window
 * that averages below `minFps` means the device can't run the scene even
 * degraded: the caller falls back to the 2D site. Fast windows just start the
 * next one. A gap longer than `pauseMs` between frames (a hidden tab stops
 * requestAnimationFrame) restarts the window instead of counting as slow.
 * Call `tick(now)` once per frame; it never allocates.
 */
export function createSlowWatch({ windowMs, minFps, pauseMs = 1000 }: { windowMs: number; minFps: number; pauseMs?: number }) {
  let start = -1;
  let last = -1;
  let frames = 0;
  return function tick(now: number): "measuring" | "slow" | "ok" {
    if (start < 0 || now - last > pauseMs) {
      start = last = now;
      frames = 0;
      return "measuring";
    }
    last = now;
    frames++;
    const elapsed = now - start;
    if (elapsed < windowMs) return "measuring";
    const fps = (frames * 1000) / elapsed;
    start = now;
    frames = 0;
    return fps < minFps ? "slow" : "ok";
  };
}
