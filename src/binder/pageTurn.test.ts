import { describe, it, expect } from "vitest";
import { experience, projects } from "@/data/resume";
import { buildSpreads, pagesInOrder, sectionsWithPages } from "./layout";
import { initialState } from "./state";
import { dragTurn, resting, springStep, statusText, turnPlan } from "./pageTurn";

const spreads = buildSpreads(experience, projects);
const pages = pagesInOrder(spreads);

describe("statusText", () => {
  it("says the binder is closed until it opens", () => {
    expect(statusText(initialState, spreads)).toBe("Binder closed");
  });
  it("names the section and the spread position", () => {
    const open = { ...initialState, open: true };
    expect(statusText(open, spreads)).toBe(`About, page 1 of ${spreads.length}`);
    expect(statusText({ ...open, index: 1 }, spreads)).toBe(`Experience, page 2 of ${spreads.length}`);
    expect(statusText({ ...open, index: 1, anchor: "projects" }, spreads)).toBe(
      `Projects, page 2 of ${spreads.length}`,
    );
  });
  it("counts pages in single mode", () => {
    const s = { ...initialState, open: true, mode: "single" as const, index: 1 };
    expect(statusText(s, spreads)).toBe(`About, page 2 of ${pages.length}`);
  });
  it("announces the inspected card and its details", () => {
    const id = experience[0].id;
    const roleOf = (cardId: string) => [...experience, ...projects].find((c) => c.id === cardId)?.role;
    const inspecting = { ...initialState, open: true, index: 1, inspecting: id };
    expect(statusText(inspecting, spreads, roleOf)).toBe(`Inspecting ${experience[0].role}`);
    expect(statusText({ ...inspecting, flipped: true }, spreads, roleOf)).toBe(
      `Showing details for ${experience[0].role}`,
    );
    expect(statusText({ ...inspecting, inspecting: null }, spreads, roleOf)).toBe(
      `Experience, page 2 of ${spreads.length}`,
    );
  });
});

describe("sectionsWithPages", () => {
  it("lists all four when every section has pages", () => {
    expect(sectionsWithPages(spreads)).toEqual(["about", "experience", "projects", "contact"]);
  });
  it("drops a section with no cards", () => {
    expect(sectionsWithPages(buildSpreads(experience, []))).toEqual(["about", "experience", "contact"]);
    expect(sectionsWithPages(buildSpreads([], projects))).toEqual(["about", "projects", "contact"]);
  });
});

describe("resting / turnPlan", () => {
  it("rests on a spread's two pages", () => {
    expect(resting(spreads, "spread", 1)).toEqual({ left: spreads[1].left, right: spreads[1].right });
  });
  it("rests on one page (blank left) in single mode", () => {
    expect(resting(spreads, "single", 3)).toEqual({ left: null, right: pages[3] });
  });
  it("turns the right page forward over the next spread", () => {
    expect(turnPlan(spreads, "spread", 0, 1)).toEqual({
      left: spreads[0].left,
      right: spreads[1].right,
      leaf: { side: "right", front: spreads[0].right, back: spreads[1].left },
    });
  });
  it("turns the left page back over the previous spread", () => {
    expect(turnPlan(spreads, "spread", 2, -1)).toEqual({
      left: spreads[1].left,
      right: spreads[2].right,
      leaf: { side: "left", front: spreads[2].left, back: spreads[1].right },
    });
  });
  it("turns single pages with a blank reverse", () => {
    expect(turnPlan(spreads, "single", 2, 1)).toEqual({
      left: null,
      right: pages[3],
      leaf: { side: "right", front: pages[2], back: null },
    });
    expect(turnPlan(spreads, "single", 2, -1)).toEqual({
      left: null,
      right: pages[2],
      leaf: { side: "left", front: null, back: pages[1] },
    });
  });
});

describe("dragTurn", () => {
  it("maps the pointer's x to how far the page has turned", () => {
    expect(dragTurn(2, 2, "right")).toBeCloseTo(0);
    expect(dragTurn(0, 2, "right")).toBeCloseTo(0.5);
    expect(dragTurn(-2, 2, "right")).toBeCloseTo(1);
    expect(dragTurn(-2, 2, "left")).toBeCloseTo(0);
    expect(dragTurn(2, 2, "left")).toBeCloseTo(1);
  });
  it("clamps beyond the page", () => {
    expect(dragTurn(9, 2, "right")).toBe(0);
    expect(dragTurn(-9, 2, "right")).toBe(1);
  });
});

describe("springStep", () => {
  it("settles on the target without overshooting far", () => {
    const s = { x: 0, v: 0 };
    let max = 0;
    for (let i = 0; i < 120; i++) {
      springStep(s, 1, 1 / 60, 60);
      max = Math.max(max, s.x);
    }
    expect(s.x).toBeCloseTo(1, 3);
    expect(max).toBeLessThan(1.01);
  });
  it("survives a long frame", () => {
    const s = { x: 0, v: 0 };
    springStep(s, 1, 0.5, 60);
    expect(Number.isFinite(s.x)).toBe(true);
    expect(s.x).toBeLessThanOrEqual(1.01);
  });
});
