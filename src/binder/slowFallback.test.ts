import { describe, it, expect } from "vitest";
import { createSlowWatch, SLOW_FALLBACK_FPS } from "./slowFallback";

type Watch = ReturnType<typeof createSlowWatch>;

function run(w: Watch, fps: number, ms: number, from = 0) {
  const verdicts: string[] = [];
  for (let t = from; t <= from + ms; t += 1000 / fps) verdicts.push(w.tick(t));
  return verdicts;
}
const make = () => createSlowWatch({ windowMs: 5000, minFps: SLOW_FALLBACK_FPS });

describe("createSlowWatch", () => {
  it("falls back below 24 fps, well under the 45 fps degrade bound", () => {
    expect(SLOW_FALLBACK_FPS).toBe(24);
    const w = make();
    const v = run(w, 10, 5200);
    const at = v.indexOf("slow");
    expect(at * 100).toBeGreaterThanOrEqual(5000); // judged only at the end of a whole window
    expect(v.slice(0, at).every((x) => x === "measuring")).toBe(true);
  });
  it("keeps 3D on devices capped at 30 fps (Low Power Mode, 30 Hz displays)", () => {
    const w = make();
    expect(run(w, 30, 30_000)).not.toContain("slow");
  });
  it("reports ok at a good frame rate and keeps watching", () => {
    const w = make();
    expect(run(w, 60, 5100)).toContain("ok");
    expect(run(w, 8, 5200, 5200)).toContain("slow");
  });
  it("restarts the window after a frame gap (rAF stopped)", () => {
    const w = make();
    run(w, 60, 3000);
    expect(w.tick(60_000)).toBe("measuring");
    expect(run(w, 60, 5100, 60_000)).not.toContain("slow");
  });
  it("ignores a hidden tab's throttled frames", () => {
    const w = make();
    w.setHidden(true, 0);
    // Background tabs throttle rAF to ~25 fps or less: never judged.
    expect(run(w, 20, 30_000)).not.toContain("slow");
  });
  it("waits ~2 s after the tab is visible again before measuring", () => {
    const w = make();
    w.setHidden(true, 0);
    run(w, 20, 10_000);
    w.setHidden(false, 10_000);
    // Slow frames during the 2 s grace and then a full window: only judged after 2 s + 5 s.
    const v = run(w, 10, 6_900, 10_000);
    expect(v).not.toContain("slow");
    expect(run(w, 10, 400, 17_000)).toContain("slow");
  });
  it("never counts frames that overlap a card capture, or the frame after one", () => {
    const w = make();
    // 60 fps, but every ~300 ms a capture stalls the page for 900 ms (~16 fps overall): excluded.
    const verdicts: string[] = [];
    let t = 0;
    for (let i = 0; i < 600; i++) {
      const busy = i % 20 === 0;
      t += busy ? 900 : 1000 / 60;
      verdicts.push(w.tick(t, busy));
    }
    expect(verdicts).not.toContain("slow");
  });
  it("still judges a slow device once captures stop", () => {
    const w = make();
    expect(w.tick(0, true)).toBe("measuring");
    // The frame right after a capture is skipped too, then a whole window is measured.
    expect(w.tick(100)).toBe("measuring");
    expect(run(w, 10, 5_300, 200)).toContain("slow");
  });
  it("restarts the window when a capture lands mid-window", () => {
    const w = make();
    run(w, 10, 4_000);
    w.tick(4_100, true);
    w.tick(4_200);
    // A fresh window starts after the capture: no verdict until 5 s later.
    expect(run(w, 10, 4_800, 4_300)).not.toContain("slow");
  });
});
