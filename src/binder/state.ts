import { firstPageOfSpread, pagesInOrder, sectionStart, spreadOfPage, type PageContent, type Section, type Spread } from "./layout";

export type Mode = "spread" | "single";
export type BinderState = {
  open: boolean;
  mode: Mode;
  /** Spread index in "spread" mode, page index in "single" mode. */
  index: number;
  inspecting: string | null;
  flipped: boolean;
  /** Section targeted by the last `goto`; cleared by next/prev. */
  anchor: Section | null;
};
export type BinderAction =
  | { type: "open" }
  | { type: "close" }
  | { type: "next" }
  | { type: "prev" }
  | { type: "goto"; section: Section }
  | { type: "setMode"; mode: Mode }
  | { type: "inspect"; cardId: string }
  | { type: "flip" }
  | { type: "release" }
  | { type: "inspectNeighbor"; dir: 1 | -1 };

export const initialState: BinderState = {
  open: false,
  mode: "spread",
  index: 0,
  inspecting: null,
  flipped: false,
  anchor: null,
};

function sectionOfPage(page: PageContent): Section {
  switch (page.kind) {
    case "about":
    case "skills":
      return "about";
    case "sleeves":
      return page.section;
    default:
      return "contact";
  }
}

function pageHoldingCard(pages: PageContent[], cardId: string): number {
  return pages.findIndex((p) => p.kind === "sleeves" && p.cardIds.includes(cardId));
}

const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), Math.max(0, max));

export function createReducer(spreads: Spread[]) {
  const pages = pagesInOrder(spreads);
  const lastIndex = (mode: Mode) => (mode === "spread" ? spreads.length : pages.length) - 1;
  const cardIds = pages.flatMap((p) => (p.kind === "sleeves" ? p.cardIds : []));

  // Index (in the given mode) of the page or spread that holds a page number.
  const indexForPage = (mode: Mode, page: number) => (mode === "spread" ? spreadOfPage(spreads, page) : page);
  // Two pages on the same spread (a blank page is skipped in single mode).
  const sameSpread = (a: number, b: number) => spreadOfPage(spreads, a) === spreadOfPage(spreads, b);

  return function reduce(s: BinderState, a: BinderAction): BinderState {
    if (s.inspecting !== null) {
      switch (a.type) {
        case "flip":
          return { ...s, flipped: !s.flipped };
        case "release":
          return { ...s, inspecting: null, flipped: false };
        case "inspectNeighbor": {
          const at = cardIds.indexOf(s.inspecting);
          const next = cardIds[at + a.dir];
          if (at === -1 || next === undefined) return s;
          const page = pageHoldingCard(pages, next);
          return { ...s, inspecting: next, flipped: false, index: indexForPage(s.mode, page) };
        }
        case "setMode":
          break; // allowed: resizing across the breakpoint must keep the inspected card
        default:
          return s;
      }
    }

    switch (a.type) {
      case "open":
        return s.open ? s : { ...s, open: true };
      case "close":
        return s.open ? { ...s, open: false } : s;
      case "next":
        if (!s.open) return { ...s, open: true };
        return { ...s, anchor: null, index: clamp(s.index + 1, lastIndex(s.mode)) };
      case "prev":
        return { ...s, anchor: null, index: clamp(s.index - 1, lastIndex(s.mode)) };
      case "goto": {
        const spreadIdx = sectionStart(spreads, a.section);
        if (s.mode === "spread") return { ...s, open: true, anchor: a.section, index: spreadIdx };
        const first = firstPageOfSpread(spreads, spreadIdx);
        const page = pages[first] && sectionOfPage(pages[first]) !== a.section &&
          pages[first + 1] && sameSpread(first, first + 1) && sectionOfPage(pages[first + 1]) === a.section
          ? first + 1
          : first;
        return { ...s, open: true, anchor: a.section, index: clamp(page, pages.length - 1) };
      }
      case "setMode": {
        if (a.mode === s.mode) return s;
        const held = s.inspecting !== null ? pageHoldingCard(pages, s.inspecting) : -1;
        if (a.mode === "single") {
          let page = held !== -1 ? held : firstPageOfSpread(spreads, s.index);
          if (held === -1 && s.anchor !== null) {
            const [l, r] = [pages[page], pages[page + 1]];
            if (l && r && sameSpread(page, page + 1) && sectionOfPage(l) !== s.anchor && sectionOfPage(r) === s.anchor) page += 1;
          }
          return { ...s, mode: "single", index: clamp(page, pages.length - 1) };
        }
        const idx = spreadOfPage(spreads, held !== -1 ? held : s.index);
        return { ...s, mode: "spread", index: clamp(idx, spreads.length - 1) };
      }
      case "inspect":
        if (!cardIds.includes(a.cardId)) return s;
        return {
          ...s,
          inspecting: a.cardId,
          flipped: false,
          index: indexForPage(s.mode, pageHoldingCard(pages, a.cardId)),
        };
      case "release":
      case "flip":
      case "inspectNeighbor":
        return s;
    }
  };
}

export function currentSection(state: BinderState, spreads: Spread[]): Section {
  const pages = pagesInOrder(spreads);
  if (state.inspecting !== null) {
    const held = pageHoldingCard(pages, state.inspecting);
    if (held !== -1) return sectionOfPage(pages[held]);
  }
  let visible: PageContent[];
  if (state.mode === "single") {
    const page = pages[clamp(state.index, pages.length - 1)];
    visible = page ? [page] : [];
  } else {
    const spread = spreads[clamp(state.index, spreads.length - 1)];
    visible = [spread?.left, spread?.right].filter((p): p is PageContent => !!p);
  }
  if (state.anchor !== null && visible.some((p) => sectionOfPage(p) === state.anchor)) return state.anchor;
  return visible[0] ? sectionOfPage(visible[0]) : "about";
}
