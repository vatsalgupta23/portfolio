import { describe, expect, it } from "vitest";
import { CARD, inspectPlacement, screenRect, slotCenter, SLOT_COUNT } from "./geometry";
import { PAGE } from "../Page";

describe("slotCenter", () => {
  it("puts four sleeves in a 2 x 2 grid inside the page", () => {
    expect(SLOT_COUNT).toBe(4);
    for (const side of ["left", "right"] as const) {
      const xs = [0, 1, 2, 3].map((i) => slotCenter(side, i));
      for (const { x, z } of xs) {
        const lo = side === "right" ? 0 : -PAGE.width;
        expect(x - CARD.width / 2).toBeGreaterThan(lo);
        expect(x + CARD.width / 2).toBeLessThan(lo + PAGE.width);
        expect(z - CARD.height / 2).toBeGreaterThan(-PAGE.height / 2);
        expect(z + CARD.height / 2).toBeLessThan(PAGE.height / 2);
      }
      // Reading order: left to right, then top (far, -z) to bottom.
      expect(xs[0].x).toBeLessThan(xs[1].x);
      expect(xs[0].z).toBeCloseTo(xs[1].z);
      expect(xs[2].z).toBeGreaterThan(xs[0].z);
      expect(xs[2].x).toBeCloseTo(xs[0].x);
    }
  });

  it("keeps cards from overlapping", () => {
    const a = slotCenter("right", 0);
    const b = slotCenter("right", 1);
    const c = slotCenter("right", 2);
    expect(b.x - a.x).toBeGreaterThan(CARD.width);
    expect(c.z - a.z).toBeGreaterThan(CARD.height);
  });

  it("has a card shaped like a trading card (63 x 88)", () => {
    expect(CARD.height / CARD.width).toBeCloseTo(88 / 63, 5);
  });
});

describe("inspectPlacement", () => {
  const fov = 32;
  const visibleHeight = (d: number) => 2 * d * Math.tan(((fov / 2) * Math.PI) / 180);

  it("fills ~70% of the viewport height on a landscape screen", () => {
    const p = inspectPlacement({ fov, aspect: 16 / 9, details: false });
    const h = visibleHeight(p.distance);
    expect(CARD.height / h).toBeCloseTo(0.7, 2);
    expect(p.offsetX).toBe(0);
    // Slightly above centre (clear of the controls), still entirely on screen.
    expect(p.offsetY).toBeGreaterThanOrEqual(0);
    expect(p.offsetY + CARD.height / 2).toBeLessThan(h / 2);
  });

  it("fits the width on a portrait phone", () => {
    const aspect = 390 / 844;
    const p = inspectPlacement({ fov, aspect, details: false });
    const visibleWidth = visibleHeight(p.distance) * aspect;
    expect(CARD.width / visibleWidth).toBeLessThanOrEqual(0.9 + 1e-9);
    expect(CARD.height / visibleHeight(p.distance)).toBeLessThanOrEqual(0.7 + 1e-9);
  });

  it("moves the card left of the details panel on wide screens", () => {
    const aspect = 16 / 9;
    const p = inspectPlacement({ fov, aspect, details: true });
    const h = visibleHeight(p.distance);
    const w = h * aspect;
    // Card's right edge stays left of the panel (which starts at 58% of the width).
    expect(0.5 + (p.offsetX + CARD.width / 2) / w).toBeLessThan(0.58);
    expect(0.5 + (p.offsetX - CARD.width / 2) / w).toBeGreaterThan(0);
  });

  it("moves the card above the details panel on portrait screens", () => {
    const aspect = 390 / 844;
    const p = inspectPlacement({ fov, aspect, details: true });
    const h = visibleHeight(p.distance);
    // Card's bottom edge (screen y from the top) stays above 45% of the height.
    expect(0.5 - (p.offsetY - CARD.height / 2) / h).toBeLessThan(0.45);
    expect(0.5 - (p.offsetY + CARD.height / 2) / h).toBeGreaterThan(0);
  });
});

describe("screenRect", () => {
  it("bounds projected points (NDC) in CSS pixels", () => {
    const r = screenRect([-0.5, 0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5], 800, 600);
    expect(r).toEqual({ x: 200, y: 150, width: 400, height: 300 });
  });
  it("flips NDC y (up) to screen y (down)", () => {
    const r = screenRect([0, 1, 1, 1, 0, 0, 1, 0], 100, 100);
    expect(r).toEqual({ x: 50, y: 0, width: 50, height: 50 });
  });
});
