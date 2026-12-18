import { describe, it, expect } from "vitest";
import { createSlowWatch } from "./slowFallback";

function run(tick: (now: number) => string, fps: number, ms: number, from = 0) {
  const verdicts: string[] = [];
  for (let t = from; t <= from + ms; t += 1000 / fps) verdicts.push(tick(t));
  return verdicts;
}

describe("createSlowWatch", () => {
  it("reports slow once a whole window averages under the bound", () => {
    const tick = createSlowWatch({ windowMs: 5000, minFps: 45 });
    const v = run(tick, 10, 5200);
    const at = v.indexOf("slow");
    expect(at).toBeGreaterThan(0);
    expect(at * 100).toBeGreaterThanOrEqual(5000); // judged only at the end of the window
    expect(v.slice(0, at).every((x) => x === "measuring")).toBe(true);
  });
  it("needs the full window before judging", () => {
    const tick = createSlowWatch({ windowMs: 5000, minFps: 45 });
    expect(run(tick, 10, 4800)).not.toContain("slow");
  });
  it("reports ok at a good frame rate and keeps watching", () => {
    const tick = createSlowWatch({ windowMs: 5000, minFps: 45 });
    const first = run(tick, 60, 5100);
    expect(first).toContain("ok");
    expect(first).not.toContain("slow");
    expect(run(tick, 8, 5200, 5200)).toContain("slow");
  });
  it("restarts the window after a pause (hidden tab) instead of calling it slow", () => {
    const tick = createSlowWatch({ windowMs: 5000, minFps: 45 });
    run(tick, 60, 3000);
    expect(tick(60_000)).toBe("measuring");
    expect(run(tick, 60, 5100, 60_000)).not.toContain("slow");
  });
});
