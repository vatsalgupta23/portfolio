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

export function buildSpreads(experience: CardData[], projects: CardData[], perPage = 4): Spread[] {
  const pages: PageContent[] = [
    { kind: "about" },
    { kind: "skills" },
    ...sleevePages("experience", experience, perPage),
    ...sleevePages("projects", projects, perPage, "Projects"),
    { kind: "education" },
    { kind: "contact" },
  ];
  const spreads: Spread[] = [];
  for (let i = 0; i < pages.length; i += 2) {
    spreads.push({ left: pages[i], right: pages[i + 1] ?? null });
  }
  return spreads;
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
