import { describe, expect, test } from "vitest";
import { profile } from "@/data/resume";
import { buildSpreads, pagesInOrder, type PageContent } from "../layout";
import { experience, projects } from "@/data/resume";
import { PAGE_TEX } from "../cards/geometry";
import { PAGE } from "../Page";
import { linkBox, pageLinks } from "./links";

const RESUME_URLS = [`mailto:${profile.email}`, profile.github, profile.linkedin];

describe("pageLinks", () => {
  test("About and Contact print the email, GitHub and LinkedIn links from resume.ts", () => {
    for (const kind of ["about", "contact"] as const) {
      const links = pageLinks({ kind });
      expect(links.map((l) => l.href)).toEqual(RESUME_URLS);
      expect(links.map((l) => l.label)).toEqual(["Email", "GitHub", "LinkedIn"]);
    }
  });

  test("other pages have no links", () => {
    expect(pageLinks(null)).toEqual([]);
    expect(pageLinks({ kind: "skills" })).toEqual([]);
    expect(pageLinks({ kind: "education" })).toEqual([]);
    expect(pageLinks({ kind: "sleeves", section: "projects", cardIds: [projects[0].id] })).toEqual([]);
  });

  test("never links a phone number", () => {
    const all = pagesInOrder(buildSpreads(experience, projects)).flatMap((p: PageContent) => pageLinks(p));
    expect(all.length).toBe(6);
    for (const l of all) {
      expect(l.href).not.toMatch(/^tel:/);
      expect(l.text).not.toMatch(/\+?\d[\d\s().-]{7,}/);
    }
  });

  test("link ids are unique across the binder", () => {
    const all = pagesInOrder(buildSpreads(experience, projects)).flatMap((p) => pageLinks(p));
    expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
  });

  test("link boxes lie on the page and don't overlap", () => {
    for (const kind of ["about", "contact"] as const) {
      const rects = pageLinks({ kind }).map((l) => l.rect);
      for (const r of rects) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(PAGE_TEX.width);
        expect(r.y + r.h).toBeLessThanOrEqual(PAGE_TEX.height);
        // Big enough to tap on a phone (the page is ~350 CSS px wide there: ≥ 24 px tall).
        expect(r.h * (350 / PAGE_TEX.width)).toBeGreaterThanOrEqual(24);
      }
      for (let i = 0; i < rects.length; i++)
        for (let j = i + 1; j < rects.length; j++) {
          const [a, b] = [rects[i], rects[j]];
          const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
          expect(apart).toBe(true);
        }
    }
  });
});

describe("linkBox", () => {
  const rect = { x: 0, y: 0, w: PAGE_TEX.width, h: PAGE_TEX.height };

  test("a full-page box on the right page covers x 0..width", () => {
    const box = linkBox("right", rect);
    expect(box.x).toBeCloseTo(PAGE.width / 2);
    expect(box.z).toBeCloseTo(0);
    expect(box.width).toBeCloseTo(PAGE.width);
    expect(box.height).toBeCloseTo(PAGE.height);
  });

  test("left pages sit left of the spine", () => {
    expect(linkBox("left", rect).x).toBeCloseTo(-PAGE.width / 2);
  });

  test("texture y runs down the page (+z)", () => {
    const top = linkBox("right", { x: 0, y: 0, w: 10, h: 10 });
    const bottom = linkBox("right", { x: 0, y: 600, w: 10, h: 10 });
    expect(bottom.z).toBeGreaterThan(top.z);
  });
});
