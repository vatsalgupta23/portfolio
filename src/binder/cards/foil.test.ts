import { describe, expect, it } from "vitest";
import { ART_WINDOW, foilConfig } from "./foil";

describe("foilConfig", () => {
  it("matches the 2D HoloCard's rarity rules", () => {
    expect(foilConfig("Rare")).toEqual({ area: "art", strength: 0.6, sparkles: false });
    expect(foilConfig("Holo Rare")).toEqual({ area: "full", strength: 0.75, sparkles: false });
    expect(foilConfig("Ultra Rare")).toEqual({ area: "full", strength: 0.85, sparkles: true });
    expect(foilConfig("Common")).toEqual({ area: "full", strength: 0, sparkles: false });
  });
});

describe("ART_WINDOW", () => {
  it("is a rect inside the card, in uv with y measured from the top", () => {
    expect(ART_WINDOW.x0).toBeGreaterThan(0);
    expect(ART_WINDOW.x1).toBeLessThan(1);
    expect(ART_WINDOW.x0).toBeLessThan(ART_WINDOW.x1);
    expect(ART_WINDOW.y0).toBeGreaterThan(0);
    expect(ART_WINDOW.y1).toBeLessThan(0.6);
    expect(ART_WINDOW.y0).toBeLessThan(ART_WINDOW.y1);
  });
});
