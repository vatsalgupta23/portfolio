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
  it("judges a visible 0.5 fps device slow (long gaps count as slow time)", () => {
    const w = make();
    // Frames every 2 s while the tab stays visible: each gap counts as 0.5 s,
    // so it reads ~2 fps and a window fills after 10 frames (~20 s).
    expect(run(w, 0.5, 22_000)).toContain("slow");
  });
  it("judges a visible 1 fps device slow within one window", () => {
    const w = make();
    const v = run(w, 1, 11_000); // reads ~2 fps (gaps clamped to 0.5 s): 10 frames fill a window
    expect(v).toContain("slow");
  });
  it("restarts the window when the tab was hidden during a gap", () => {
    const w = make();
    run(w, 60, 3000);
    // rAF stops while hidden; visible again 57 s later.
    w.setHidden(true, 3_000);
    w.setHidden(false, 60_000);
    expect(w.tick(60_000)).toBe("measuring");
    // Grace (2 s) then a fresh window of fast frames: never slow.
    expect(run(w, 60, 8_000, 60_000)).not.toContain("slow");
  });
  it("a hidden gap is not counted as slow time once visible", () => {
    const w = make();
    run(w, 60, 3000);
    w.setHidden(true, 3_000);
    w.setHidden(false, 60_000);
    // 60 fps after the grace: the 57 s gap must not drag the average down.
    const v = run(w, 60, 7_100, 60_000);
    expect(v).not.toContain("slow");
    expect(v).toContain("ok");
  });
  it("still excludes capture-busy frames even across long gaps", () => {
    const w = make();
    // A 3 s capture stall, then 10 fast frames (60 fps), repeated. Counted,
    // the stalls (clamped to 0.5 s each) would make it ~16 fps: slow.
    const verdicts: string[] = [];
    let t = 0;
    for (let i = 0; i < 220; i++) {
      const busy = i % 11 === 0;
      t += busy ? 3_000 : 1000 / 60;
      verdicts.push(w.tick(t, busy));
    }
    // (Each capture restarts the window, so no verdict at all here.)
    expect(verdicts).not.toContain("slow");
  });
  it("keeps a 30 fps device in 3D through one 2 s stall", () => {
    const w = make();
    const v = run(w, 30, 3_000);
    v.push(w.tick(5_000)); // one 2 s gap (a GC pause, a busy tab)
    v.push(...run(w, 30, 10_000, 5_000 + 1000 / 30));
    expect(v).not.toContain("slow");
  });
  it("keeps 3D after a 10-minute gap with no visibilitychange (sleep/resume)", () => {
    const w = make();
    const v = run(w, 60, 3_000);
    v.push(w.tick(603_000));
    v.push(...run(w, 60, 10_000, 603_000 + 1000 / 60));
    expect(v).not.toContain("slow");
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
