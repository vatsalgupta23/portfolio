import { describe, it, expect } from "vitest";
import { experience, projects, type CardData } from "@/data/resume";
import {
  buildSpreads,
  firstPageOfSpread,
  pagesInOrder,
  sectionStart,
  sectionsWithPages,
  spreadOfPage,
  type PageContent,
  type Section,
  type Spread,
} from "./layout";
import { createReducer, currentSection, initialState } from "./state";

function clones(n: number): CardData[] {
  return Array.from({ length: n }, (_, i) => ({ ...experience[i % experience.length], id: `exp-${i}` }));
}

function projectClones(n: number): CardData[] {
  return Array.from({ length: n }, (_, i) => ({ ...projects[i % projects.length], id: `proj-${i}` }));
}

const inSection = (p: PageContent | null, section: Section) =>
  p !== null &&
  (section === "about"
    ? p.kind === "about" || p.kind === "skills"
    : section === "contact"
      ? p.kind === "education" || p.kind === "contact"
      : p.kind === "sleeves" && p.section === section);
const spreadHas = (s: Spread, section: Section) => inSection(s.left, section) || inSection(s.right, section);

describe("buildSpreads", () => {
  it("lays out the current data in three spreads", () => {
    expect(buildSpreads(experience, projects)).toEqual([
      { left: { kind: "about" }, right: { kind: "skills" } },
      {
        left: { kind: "sleeves", section: "experience", cardIds: experience.map((c) => c.id) },
        right: { kind: "sleeves", section: "projects", cardIds: projects.map((c) => c.id), header: "Projects" },
      },
      { left: { kind: "education" }, right: { kind: "contact" } },
    ]);
  });

  it("adds a page for a 9th experience card and starts projects on a new page", () => {
    const exp = clones(9);
    const spreads = buildSpreads(exp, projects);
    const pages = pagesInOrder(spreads);
    const expPages = pages.filter((p) => p.kind === "sleeves" && p.section === "experience");
    expect(expPages.map((p) => (p.kind === "sleeves" ? p.cardIds.length : 0))).toEqual([4, 4, 1]);
    const projPage = pages.find((p) => p.kind === "sleeves" && p.section === "projects");
    expect(projPage).toBeDefined();
    expect(expPages).not.toContain(projPage);
    for (const p of pages) if (p.kind === "sleeves") expect(p.cardIds.length).toBeLessThanOrEqual(4);
    expect(spreads).toHaveLength(4);
  });

  it("keeps tabs pointing at the right spread with 9 experience cards", () => {
    const spreads = buildSpreads(clones(9), projects);
    const hasProjects = (p: PageContent | null) => p?.kind === "sleeves" && p.section === "projects";
    const i = sectionStart(spreads, "projects");
    expect(hasProjects(spreads[i].left) || hasProjects(spreads[i].right)).toBe(true);
    expect(i === 0 || !spreads[i - 1] || ![spreads[i - 1].left, spreads[i - 1].right].some(hasProjects)).toBe(true);
    expect(sectionStart(spreads, "contact")).toBe(spreads.length - 1);
    expect(sectionStart(spreads, "experience")).toBe(1);
  });

  it("keeps Education beside Contact when the pages before them are odd", () => {
    // 0 projects => about, skills, exp, [blank] | edu, contact
    const spreads = buildSpreads(experience, []);
    expect(spreads[spreads.length - 1]).toEqual({ left: { kind: "education" }, right: { kind: "contact" } });
    expect(spreads[spreads.length - 2].right).toBeNull();
    for (const s of buildSpreads(experience, projects)) expect(s.left).not.toBeNull();
  });

  // Project counts the owner's routine can reach, at 1 and 4 per page.
  for (const perPage of [1, 4]) {
    for (let n = 2; n <= 9; n++) {
      it(`ends on [education, contact] with ${n} projects (${perPage} per page), tabs on the right spreads`, () => {
        const spreads = buildSpreads(experience, projectClones(n), perPage);
        expect(spreads[spreads.length - 1]).toEqual({ left: { kind: "education" }, right: { kind: "contact" } });
        // Every spread but the last has a real left page; a blank is only ever a right page.
        for (const s of spreads) expect(s.left).not.toBeNull();
        // No other spread holds education or contact.
        spreads.slice(0, -1).forEach((s) => expect(spreadHas(s, "contact")).toBe(false));

        const sections = sectionsWithPages(spreads);
        expect(sections).toEqual(["about", "experience", "projects", "contact"]);
        for (const section of sections) {
          const i = sectionStart(spreads, section);
          expect(spreadHas(spreads[i], section), `${section} -> spread ${i}`).toBe(true);
          // It's the first spread with that section.
          for (let j = 0; j < i; j++) expect(spreadHas(spreads[j], section)).toBe(false);
        }
        expect(sectionStart(spreads, "contact")).toBe(spreads.length - 1);

        // Tabs land on the right section in both modes, and single mode skips blanks.
        const reduce = createReducer(spreads);
        const pages = pagesInOrder(spreads);
        for (const section of sections) {
          const spreadState = reduce({ ...initialState, open: true }, { type: "goto", section });
          expect(currentSection(spreadState, spreads)).toBe(section);
          const single = reduce({ ...initialState, open: true, mode: "single" }, { type: "goto", section });
          expect(currentSection(single, spreads), `single ${section}`).toBe(section);
          expect(pages[single.index]).toBeDefined();
          expect(inSection(pages[single.index], section)).toBe(true);
          // Switching modes keeps the same spread.
          const back = reduce(single, { type: "setMode", mode: "spread" });
          expect(back.index).toBe(spreadState.index);
        }
      });
    }
  }

  it("maps page indices to spreads across a blank page", () => {
    const spreads = buildSpreads(experience, []); // [about, skills] [exp, null] [edu, contact]
    expect(pagesInOrder(spreads).map((p) => p.kind)).toEqual(["about", "skills", "sleeves", "education", "contact"]);
    expect([0, 1, 2].map((i) => firstPageOfSpread(spreads, i))).toEqual([0, 2, 3]);
    expect([0, 1, 2, 3, 4].map((p) => spreadOfPage(spreads, p))).toEqual([0, 0, 1, 2, 2]);
  });

  it("respects a custom perPage", () => {
    const pages = pagesInOrder(buildSpreads(experience, projects, 2));
    const sleeves = pages.filter((p) => p.kind === "sleeves");
    // Each section is split into pages of 2 on its own, so a section with an odd count ends on a page of 1.
    const chunks = (n: number) => Array.from({ length: Math.ceil(n / 2) }, (_, i) => Math.min(2, n - i * 2));
    expect(sleeves.map((p) => (p.kind === "sleeves" ? p.cardIds.length : 0))).toEqual([
      ...chunks(experience.length),
      ...chunks(projects.length),
    ]);
  });
});

describe("sectionStart", () => {
  const spreads = buildSpreads(experience, projects);
  it("finds each section", () => {
    expect(sectionStart(spreads, "about")).toBe(0);
    expect(sectionStart(spreads, "experience")).toBe(1);
    expect(sectionStart(spreads, "projects")).toBe(1);
    expect(sectionStart(spreads, "contact")).toBe(2);
  });
});

describe("pagesInOrder", () => {
  it("returns pages left to right, skipping null", () => {
    expect(pagesInOrder(buildSpreads(experience, projects)).map((p) => p.kind)).toEqual([
      "about", "skills", "sleeves", "sleeves", "education", "contact",
    ]);
    expect(pagesInOrder([{ left: { kind: "about" }, right: null }])).toEqual([{ kind: "about" }]);
  });
});
