import type { CardData } from "@/data/resume";

export type PageContent =
  | { kind: "about" }
  | { kind: "skills" }
  | { kind: "education" }
  | { kind: "contact" }
  | { kind: "sleeves"; section: "experience" | "projects"; cardIds: string[]; header?: string };

export type Spread = { left: PageContent | null; right: PageContent | null };
export type Section = "about" | "experience" | "projects" | "contact";

function sleevePages(
  section: "experience" | "projects",
  cards: CardData[],
  perPage: number,
  header?: string,
): PageContent[] {
  const size = Math.max(1, Math.floor(perPage));
  const pages: PageContent[] = [];
  for (let i = 0; i < cards.length; i += size) {
    const page: PageContent = {
      kind: "sleeves",
      section,
      cardIds: cards.slice(i, i + size).map((c) => c.id),
    };
    if (header && i === 0) page.header = header;
    pages.push(page);
  }
  return pages;
}

/**
 * Pages in reading order, two to a spread. Education and Contact always share
 * the last spread ("Education & contact"): when the pages before them are an
 * odd count, the last project (or experience) spread gets a blank right page.
 */
export function buildSpreads(experience: CardData[], projects: CardData[], perPage = 4): Spread[] {
  const body: (PageContent | null)[] = [
    { kind: "about" },
    { kind: "skills" },
    ...sleevePages("experience", experience, perPage),
    ...sleevePages("projects", projects, perPage, "Projects"),
  ];
  if (body.length % 2 === 1) body.push(null);
  const pages = [...body, { kind: "education" } as const, { kind: "contact" } as const];
  const spreads: Spread[] = [];
  for (let i = 0; i < pages.length; i += 2) {
    spreads.push({ left: pages[i], right: pages[i + 1] ?? null });
  }
  return spreads;
}

/**
 * Index into `pagesInOrder(spreads)` of the first page on spread `spread`.
 * Blank (null) pages are skipped in single-page mode, so this isn't 2·spread.
 */
export function firstPageOfSpread(spreads: Spread[], spread: number): number {
  let n = 0;
  for (let i = 0; i < Math.min(spread, spreads.length); i++) {
    if (spreads[i].left) n++;
    if (spreads[i].right) n++;
  }
  return n;
}

/** Spread holding page `page` (an index into `pagesInOrder(spreads)`). */
export function spreadOfPage(spreads: Spread[], page: number): number {
  let n = 0;
  for (let i = 0; i < spreads.length; i++) {
    n += (spreads[i].left ? 1 : 0) + (spreads[i].right ? 1 : 0);
    if (page < n) return i;
  }
  return Math.max(0, spreads.length - 1);
}

export function sectionStart(spreads: Spread[], section: Section): number {
  if (section === "contact") return Math.max(0, spreads.length - 1);
  const matches = (p: PageContent | null) =>
    p !== null && (section === "about" ? p.kind === "about" : p.kind === "sleeves" && p.section === section);
  const i = spreads.findIndex((s) => matches(s.left) || matches(s.right));
  return i === -1 ? 0 : i;
}

export function pagesInOrder(spreads: Spread[]): PageContent[] {
  return spreads.flatMap((s) => [s.left, s.right]).filter((p): p is PageContent => p !== null);
}

const SECTIONS: Section[] = ["about", "experience", "projects", "contact"];

/**
 * Sections that have at least one page, in tab order. A section with no
 * cards gets no tab: `sectionStart` would send it to the cover.
 */
export function sectionsWithPages(spreads: Spread[]): Section[] {
  const pages = pagesInOrder(spreads);
  return SECTIONS.filter((section) => {
    switch (section) {
      case "about":
        return pages.some((p) => p.kind === "about");
      case "contact":
        return pages.some((p) => p.kind === "contact" || p.kind === "education");
      default:
        return pages.some((p) => p.kind === "sleeves" && p.section === section);
    }
  });
}
