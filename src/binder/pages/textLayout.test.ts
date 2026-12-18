import { describe, expect, test } from "vitest";
import { skills } from "@/data/resume";
import { PAGE_TEX } from "../cards/geometry";
import { flowItems, wrapLines } from "./textLayout";

/** A monospace stand-in for canvas measureText: every character is `size * 0.55` wide. */
const measure = (size: number) => (text: string) => text.length * size * 0.55;

describe("wrapLines", () => {
  test("breaks at spaces and keeps every line within the width", () => {
    const text = "I study computer science at Michigan State University. This year I interned at Delta Dental.";
    const lines = wrapLines(text, 160, measure(10));
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(measure(10)(l)).toBeLessThanOrEqual(160);
    expect(lines.join(" ")).toBe(text);
  });

  test("a single word wider than the line still gets its own line", () => {
    expect(wrapLines("a supercalifragilistic b", 40, measure(10))).toEqual(["a", "supercalifragilistic", "b"]);
  });
});

describe("flowItems", () => {
  const box = { x: 44, y: 150, w: PAGE_TEX.width - 88, h: PAGE_TEX.height - 190 };

  test("the current skills fit the checklist at a readable size", () => {
    const out = flowItems(skills, box, measure);
    expect(out.size).toBeGreaterThanOrEqual(13);
    expect(out.bottom).toBeLessThanOrEqual(box.y + box.h);
    const placed = out.groups.flatMap((g) => g.items);
    expect(placed.length).toBe(skills.flatMap((s) => s.items).length);
    for (const it of placed) expect(it.x + it.w).toBeLessThanOrEqual(box.x + box.w + 0.01);
  });

  test("many more skills shrink the type (down to a floor) instead of running off the page", () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      label: `Group ${i}`,
      items: Array.from({ length: 12 }, (_, j) => `Skill number ${i}-${j}`),
    }));
    const out = flowItems(many, box, measure);
    expect(out.size).toBeLessThan(flowItems(skills, box, measure).size);
    expect(out.size).toBeGreaterThanOrEqual(9);
  });
});
