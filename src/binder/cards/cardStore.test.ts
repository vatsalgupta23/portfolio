import { describe, expect, it } from "vitest";
import { CardStore } from "./cardStore";

describe("CardStore capture tracking", () => {
  it("reports no capture before any has run", () => {
    expect(new CardStore().capturedSince(-Infinity)).toBe(false);
  });
  it("covers a running capture and anything since it ended", () => {
    const s = new CardStore();
    s.beginCapture();
    expect(s.capturedSince(1_000)).toBe(true);
    s.endCapture(500);
    expect(s.capturedSince(400)).toBe(true);
    expect(s.capturedSince(600)).toBe(false);
  });
  it("is never at rest while the inspected card moves", () => {
    const s = new CardStore();
    s.setResting(true, 10);
    expect(s.restingSince).toBe(10);
    s.setInspectorMoving(true);
    s.setResting(true, 20);
    expect(s.restingSince).toBeNull();
    s.setInspectorMoving(false);
    s.setResting(true, 30);
    expect(s.restingSince).toBe(30);
  });
});
