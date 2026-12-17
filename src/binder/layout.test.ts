import { describe, it, expect } from "vitest";
import { experience, projects, type CardData } from "@/data/resume";
import { buildSpreads, pagesInOrder, sectionStart, type PageContent } from "./layout";

function clones(n: number): CardData[] {
  return Array.from({ length: n }, (_, i) => ({ ...experience[i % experience.length], id: `exp-${i}` }));
}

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

  it("puts a null right page only on the final spread", () => {
    // 1 exp page + 1 project page => about, skills, exp, proj, edu, contact (even)
    // 0 projects => about, skills, exp, edu, contact (odd)
    const spreads = buildSpreads(experience, []);
    spreads.forEach((s, i) => {
      if (i < spreads.length - 1) expect(s.right).not.toBeNull();
    });
    expect(spreads[spreads.length - 1].right).toBeNull();
    expect(spreads[spreads.length - 1].left).toEqual({ kind: "contact" });
    for (const s of buildSpreads(experience, projects)) expect(s.left).not.toBeNull();
  });

  it("respects a custom perPage", () => {
    const pages = pagesInOrder(buildSpreads(experience, projects, 2));
    const sleeves = pages.filter((p) => p.kind === "sleeves");
    expect(sleeves.map((p) => (p.kind === "sleeves" ? p.cardIds.length : 0))).toEqual([2, 2, 2]);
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
