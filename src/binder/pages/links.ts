import { profile } from "@/data/resume";
import { PAGE_TEX } from "../cards/geometry";
import type { PageContent } from "../layout";
import { PAGE } from "../Page";
import type { Side } from "../pageTurn";

/** A box in page-texture pixels (512 wide; y runs down the page). */
export type TexRect = { x: number; y: number; w: number; h: number };

export type PageLink = {
  /** Unique across the binder (each text page appears once). */
  id: string;
  /** Short name: "Email", "GitHub", "LinkedIn". */
  label: string;
  /** What the page prints in the box. */
  text: string;
  /** Accessible name of the HTML mirror. */
  name: string;
  href: string;
  rect: TexRect;
};

/** Only the owner's public links (resume.ts); the phone number stays private. */
const LINKS = [
  { key: "email", label: "Email", href: `mailto:${profile.email}`, value: profile.email },
  { key: "github", label: "GitHub", href: profile.github, value: bare(profile.github) },
  { key: "linkedin", label: "LinkedIn", href: profile.linkedin, value: bare(profile.linkedin) },
] as const;

/** "https://www.linkedin.com/in/x" → "linkedin.com/in/x". */
function bare(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

/** About: three tappable labels in a row at the foot of the ID page. */
export const ABOUT_LINK_ROW = { x: 44, y: 628, w: 132, h: 44, gap: 14 } as const;
/** Contact: one row per link (a caption above a wide box). */
export const CONTACT_ROWS = { x: 44, y: 186, w: 424, h: 48, pitch: 104 } as const;

/** The links printed on a page, with where they're printed. */
export function pageLinks(content: PageContent | null): PageLink[] {
  if (content?.kind === "about") {
    const { x, y, w, h, gap } = ABOUT_LINK_ROW;
    return LINKS.map((l, i) => ({
      id: `about:${l.key}`,
      label: l.label,
      text: l.label,
      name: l.label,
      href: l.href,
      rect: { x: x + i * (w + gap), y, w, h },
    }));
  }
  if (content?.kind === "contact") {
    const { x, y, w, h, pitch } = CONTACT_ROWS;
    return LINKS.map((l, i) => ({
      id: `contact:${l.key}`,
      label: l.label,
      text: l.value,
      name: `${l.label} ${l.value}`,
      href: l.href,
      rect: { x, y: y + i * pitch, w, h },
    }));
  }
  return [];
}

const UX = PAGE.width / PAGE_TEX.width;
const UZ = PAGE.height / PAGE_TEX.height;

/**
 * A texture box in binder space: centre (x across, z down the page) and size,
 * on the left or right page (same mapping as the sleeves, cards/geometry.ts).
 */
export function linkBox(side: Side, r: TexRect): { x: number; z: number; width: number; height: number } {
  const origin = side === "right" ? 0 : -PAGE.width;
  return {
    x: origin + (r.x + r.w / 2) * UX,
    z: -PAGE.height / 2 + (r.y + r.h / 2) * UZ,
    width: r.w * UX,
    height: r.h * UZ,
  };
}
