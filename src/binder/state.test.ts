import { describe, it, expect } from "vitest";
import { experience, projects, type CardData } from "@/data/resume";
import { buildSpreads, pagesInOrder } from "./layout";
import { createReducer, currentSection, initialState, type BinderState } from "./state";

function clones(n: number): CardData[] {
  return Array.from({ length: n }, (_, i) => ({ ...experience[i % experience.length], id: `exp-${i}` }));
}

const spreads = buildSpreads(experience, projects); // 3 spreads, 6 pages
const reduce = createReducer(spreads);
const opened: BinderState = { ...initialState, open: true };

describe("initialState", () => {
  it("is closed, spread mode, nothing inspected", () => {
    expect(initialState).toEqual({ open: false, mode: "spread", index: 0, inspecting: null, flipped: false, anchor: null });
  });
});

describe("open / close / next / prev", () => {
  it("opens and closes", () => {
    expect(reduce(initialState, { type: "open" }).open).toBe(true);
    expect(reduce(opened, { type: "close" }).open).toBe(false);
  });
  it("next while closed opens instead of advancing", () => {
    expect(reduce(initialState, { type: "next" })).toEqual({ ...initialState, open: true });
  });
  it("clamps at both ends in spread mode", () => {
    let s = opened;
    for (let i = 0; i < 10; i++) s = reduce(s, { type: "next" });
    expect(s.index).toBe(spreads.length - 1);
    for (let i = 0; i < 10; i++) s = reduce(s, { type: "prev" });
    expect(s.index).toBe(0);
  });
  it("clamps at both ends in single mode", () => {
    const n = pagesInOrder(spreads).length;
    let s: BinderState = { ...opened, mode: "single" };
    for (let i = 0; i < 20; i++) s = reduce(s, { type: "next" });
    expect(s.index).toBe(n - 1);
    for (let i = 0; i < 20; i++) s = reduce(s, { type: "prev" });
    expect(s.index).toBe(0);
  });
});

describe("goto", () => {
  it("lands on sectionStart in spread mode", () => {
    expect(reduce(opened, { type: "goto", section: "projects" }).index).toBe(1);
    expect(reduce(opened, { type: "goto", section: "contact" }).index).toBe(2);
    expect(reduce({ ...opened, index: 2 }, { type: "goto", section: "about" }).index).toBe(0);
  });
  it("opens a closed binder and lands on the section", () => {
    expect(reduce(initialState, { type: "goto", section: "projects" })).toMatchObject({ open: true, index: 1 });
  });
  it("lands on the section's first page in single mode", () => {
    const s: BinderState = { ...opened, mode: "single" };
    expect(reduce(s, { type: "goto", section: "experience" }).index).toBe(2);
    expect(reduce(s, { type: "goto", section: "projects" }).index).toBe(3);
    expect(reduce(s, { type: "goto", section: "contact" }).index).toBe(4);
  });
});

describe("setMode", () => {
  it("maps a spread to its left page and back", () => {
    const single = reduce({ ...opened, index: 1 }, { type: "setMode", mode: "single" });
    expect(single).toMatchObject({ mode: "single", index: 2 });
    const page3: BinderState = { ...single, index: 3 };
    expect(reduce(page3, { type: "setMode", mode: "spread" })).toMatchObject({ mode: "spread", index: 1 });
  });
  it("keeps inspecting and the section when resized while inspecting a left-page card", () => {
    const id = experience[0].id;
    const s: BinderState = { ...opened, index: 1, inspecting: id, flipped: true };
    const single = reduce(s, { type: "setMode", mode: "single" });
    expect(single).toMatchObject({ mode: "single", index: 2, inspecting: id, flipped: true });
    expect(currentSection(single, spreads)).toBe("experience");
    const back = reduce(single, { type: "setMode", mode: "spread" });
    expect(back).toMatchObject({ mode: "spread", index: 1, inspecting: id });
    expect(currentSection(back, spreads)).toBe("experience");
  });
  it("picks the right page when the inspected card is on it", () => {
    const id = projects[0].id;
    const s: BinderState = { ...opened, index: 1, inspecting: id };
    const single = reduce(s, { type: "setMode", mode: "single" });
    expect(single).toMatchObject({ index: 3, inspecting: id });
    expect(currentSection(single, spreads)).toBe("projects");
    expect(reduce(single, { type: "setMode", mode: "spread" })).toMatchObject({ index: 1, inspecting: id });
  });
  it("is a no-op for the same mode", () => {
    expect(reduce(opened, { type: "setMode", mode: "spread" })).toBe(opened);
  });
});

describe("inspect / flip / release", () => {
  it("inspect sets the card and unflips; flip toggles; release clears both", () => {
    const id = experience[0].id;
    const a = reduce({ ...opened, flipped: true }, { type: "inspect", cardId: id });
    expect(a).toMatchObject({ inspecting: id, flipped: false });
    const b = reduce(a, { type: "flip" });
    expect(b.flipped).toBe(true);
    expect(reduce(b, { type: "flip" }).flipped).toBe(false);
    expect(reduce(b, { type: "release" })).toMatchObject({ inspecting: null, flipped: false });
  });
  it("ignores an unknown card id", () => {
    expect(reduce(opened, { type: "inspect", cardId: "nope" })).toBe(opened);
  });
  it("ignores flip when nothing is inspected", () => {
    expect(reduce(opened, { type: "flip" })).toBe(opened);
  });
});

describe("while inspecting", () => {
  const inspecting: BinderState = { ...opened, index: 1, inspecting: experience[0].id };
  it("ignores navigation actions", () => {
    for (const a of [
      { type: "next" }, { type: "prev" }, { type: "close" }, { type: "open" },
      { type: "goto", section: "about" }, { type: "inspect", cardId: projects[0].id },
    ] as const) {
      expect(reduce(inspecting, a)).toBe(inspecting);
    }
  });
});

describe("inspectNeighbor", () => {
  const ids = pagesInOrder(spreads).flatMap((p) => (p.kind === "sleeves" ? p.cardIds : []));
  it("walks card ids in layout order and clamps at the ends", () => {
    let s: BinderState = { ...opened, index: 1, inspecting: ids[0], flipped: true };
    s = reduce(s, { type: "inspectNeighbor", dir: 1 });
    expect(s).toMatchObject({ inspecting: ids[1], flipped: false });
    expect(reduce(s, { type: "inspectNeighbor", dir: -1 }).inspecting).toBe(ids[0]);
    const first = { ...opened, index: 1, inspecting: ids[0] };
    expect(reduce(first, { type: "inspectNeighbor", dir: -1 })).toBe(first);
    const last = { ...opened, index: 1, inspecting: ids[ids.length - 1] };
    expect(reduce(last, { type: "inspectNeighbor", dir: 1 })).toBe(last);
  });
  it("crosses pages and updates the index (spread and single)", () => {
    const exp = clones(5);
    const sp = buildSpreads(exp, projects); // pages: about, skills, exp(4), exp(1), projects, edu, contact
    const r = createReducer(sp);
    const s = r({ ...opened, index: 1, inspecting: "exp-4" }, { type: "inspectNeighbor", dir: 1 });
    expect(s).toMatchObject({ inspecting: projects[0].id, index: 2 });
    const single = r(
      { ...opened, mode: "single", index: 2, inspecting: "exp-3" },
      { type: "inspectNeighbor", dir: 1 },
    );
    expect(single).toMatchObject({ inspecting: "exp-4", index: 3 });
  });
  it("is ignored when nothing is inspected", () => {
    expect(reduce(opened, { type: "inspectNeighbor", dir: 1 })).toBe(opened);
  });
});

describe("currentSection", () => {
  it("maps spreads", () => {
    expect(currentSection({ ...opened, index: 0 }, spreads)).toBe("about");
    expect(currentSection({ ...opened, index: 1 }, spreads)).toBe("experience");
    expect(currentSection({ ...opened, index: 2 }, spreads)).toBe("contact");
  });
  it("maps single pages", () => {
    const sections = [0, 1, 2, 3, 4, 5].map((i) =>
      currentSection({ ...opened, mode: "single", index: i }, spreads),
    );
    expect(sections).toEqual(["about", "about", "experience", "projects", "contact", "contact"]);
  });
});

describe("inspect syncs index", () => {
  it("moves to the page holding an off-spread card, and round-trips modes", () => {
    const id = projects[0].id; // on spread 1 / page 3
    const s = reduce({ ...opened, index: 0 }, { type: "inspect", cardId: id });
    expect(s.index).toBe(1);
    const single = reduce(s, { type: "setMode", mode: "single" });
    expect(single).toMatchObject({ index: 3, inspecting: id });
    expect(reduce(single, { type: "setMode", mode: "spread" })).toMatchObject({ index: 1, inspecting: id });
  });
  it("setMode derives from the inspected card even if index is stale", () => {
    const id = projects[0].id;
    const stale: BinderState = { ...opened, index: 0, inspecting: id };
    expect(reduce(stale, { type: "setMode", mode: "single" }).index).toBe(3);
    const staleSingle: BinderState = { ...opened, mode: "single", index: 0, inspecting: id };
    expect(reduce(staleSingle, { type: "setMode", mode: "spread" }).index).toBe(1);
  });
  it("inspect in single mode lands on the page", () => {
    const s = reduce({ ...opened, mode: "single" }, { type: "inspect", cardId: projects[0].id });
    expect(s.index).toBe(3);
  });
});

describe("anchor", () => {
  it("goto records the anchor and currentSection announces it", () => {
    const s = reduce(opened, { type: "goto", section: "projects" });
    expect(s.anchor).toBe("projects");
    expect(currentSection(s, spreads)).toBe("projects");
    const single = reduce(s, { type: "setMode", mode: "single" });
    expect(currentSection(single, spreads)).toBe("projects");
    expect(single.index).toBe(3);
  });
  it("next/prev clear the anchor", () => {
    const s = reduce(opened, { type: "goto", section: "projects" });
    expect(reduce(s, { type: "next" }).anchor).toBeNull();
    expect(reduce(s, { type: "prev" }).anchor).toBeNull();
    expect(currentSection(reduce(s, { type: "prev" }), spreads)).toBe("about");
  });
  it("ignores an anchor whose section is not visible", () => {
    expect(currentSection({ ...opened, index: 0, anchor: "projects" }, spreads)).toBe("about");
  });
  it("an inspected card wins over the anchor", () => {
    const s = reduce(reduce(opened, { type: "goto", section: "projects" }), { type: "inspect", cardId: experience[0].id });
    expect(currentSection(s, spreads)).toBe("experience");
  });
});
