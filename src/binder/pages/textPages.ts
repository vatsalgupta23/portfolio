import { activities, intro, profile, skills } from "@/data/resume";
import { PAGE_TEX } from "../cards/geometry";
import type { PageContent } from "../layout";
import { cssFont, PALETTE } from "../paper";
import { CONTACT_ROWS, pageLinks, type PageLink } from "./links";
import { flowItems, wrapLines } from "./textLayout";

/**
 * The binder's text pages (About, Skills, Education, Contact), printed on
 * the page-art canvas (pageTextures.ts) in the site's own fonts (next/font's
 * CSS variables). Coordinates are page-texture pixels (512 wide); the canvas
 * may be drawn at a higher resolution under a scale transform.
 */

export type TextPage = Extract<PageContent, { kind: "about" | "skills" | "education" | "contact" }>;

export function isTextPage(content: PageContent | null): content is TextPage {
  return content !== null && content.kind !== "sleeves";
}

const W = PAGE_TEX.width;
const H = PAGE_TEX.height;
const LEFT = 44;
const RIGHT = W - 44;
const CARD_GREEN = "#2f4a3c";
const CARD_WHITE = "#fffdf8";

type Fonts = { serif: string; sans: string; mono: string };

function fonts(): Fonts {
  return {
    serif: cssFont("--font-serif", "serif"),
    sans: cssFont("--font-body", "sans-serif"),
    mono: cssFont("--font-mono-face", "monospace"),
  };
}

/** Font strings the text pages use, for document.fonts.load (so the canvas never draws a fallback for good). */
export function textPageFonts(): string[] {
  const f = fonts();
  return [`600 28px ${f.serif}`, `400 15px ${f.sans}`, `500 15px ${f.sans}`, `600 15px ${f.sans}`, `500 15px ${f.mono}`, `400 15px ${f.mono}`];
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  if (typeof g.roundRect === "function") g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
}

/** Largest size (stepping down to `min`) at which `text` fits `width`. */
function fitSize(g: CanvasRenderingContext2D, text: string, font: (size: number) => string, size: number, width: number, min: number) {
  for (let s = size; s > min; s--) {
    g.font = font(s);
    if (g.measureText(text).width <= width) return s;
  }
  g.font = font(min);
  return min;
}

/** A small "opens elsewhere" arrow (drawn: the fonts may not have the glyph). */
function arrow(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.beginPath();
  g.moveTo(x, y + s);
  g.lineTo(x + s, y);
  g.moveTo(x + s * 0.35, y);
  g.lineTo(x + s, y);
  g.lineTo(x + s, y + s * 0.65);
  g.stroke();
}

/** A printed link: a pale box, the text in mono ink-blue, underlined, with an arrow. */
function linkBox(g: CanvasRenderingContext2D, f: Fonts, link: PageLink, size: number, align: "center" | "left") {
  const { x, y, w, h } = link.rect;
  roundRect(g, x + 0.5, y + 0.5, w - 1, h - 1, 8);
  g.fillStyle = CARD_WHITE;
  g.fill();
  g.strokeStyle = "rgba(36, 69, 111, 0.45)";
  g.lineWidth = 1.5;
  g.stroke();
  const s = fitSize(g, link.text, (n) => `500 ${n}px ${f.mono}`, size, w - 48, 11);
  const tw = g.measureText(link.text).width;
  const tx = align === "center" ? x + (w - tw - 16) / 2 : x + 16;
  const base = y + h / 2 + s * 0.36;
  g.fillStyle = PALETTE.accent2;
  g.textAlign = "left";
  g.fillText(link.text, tx, base);
  g.fillRect(tx, base + 4, tw, 1.5);
  g.strokeStyle = PALETTE.accent2;
  g.lineWidth = 1.8;
  arrow(g, tx + tw + 7, base - s * 0.62, s * 0.55);
}

function label(g: CanvasRenderingContext2D, f: Fonts, text: string, x: number, y: number, color: string = PALETTE.muted) {
  g.font = `500 11px ${f.mono}`;
  g.fillStyle = color;
  g.fillText(text.toUpperCase(), x, y);
}

/** Paragraphs in a box, stepping the size down until they fit above `bottom`. */
function paragraphs(g: CanvasRenderingContext2D, f: Fonts, texts: readonly string[], top: number, bottom: number) {
  for (let size = 15; size >= 11; size--) {
    const lh = Math.round(size * 1.55);
    g.font = `400 ${size}px ${f.sans}`;
    const blocks = texts.map((t) => wrapLines(t, RIGHT - LEFT, (s) => g.measureText(s).width));
    const height = blocks.reduce((n, b) => n + b.length * lh, 0) + (blocks.length - 1) * Math.round(size * 0.8);
    if (height > bottom - top && size > 11) continue;
    let y = top + size;
    blocks.forEach((lines, i) => {
      g.fillStyle = i === 0 ? PALETTE.ink : PALETTE.muted;
      for (const line of lines) {
        g.fillText(line, LEFT, y);
        y += lh;
      }
      y += Math.round(size * 0.8);
    });
    return;
  }
}

/** About: an ID card (monogram, name, role, school), the intro and three link labels. */
function drawAbout(g: CanvasRenderingContext2D, f: Fonts) {
  const card = { x: LEFT, y: 140, w: RIGHT - LEFT, h: 196 };
  // A hard offset shadow (a blurred one is slow to draw on weak devices).
  roundRect(g, card.x + 1, card.y + 3, card.w, card.h, 12);
  g.fillStyle = "rgba(33, 28, 20, 0.12)";
  g.fill();
  roundRect(g, card.x, card.y, card.w, card.h, 12);
  g.fillStyle = CARD_WHITE;
  g.fill();
  g.save();
  roundRect(g, card.x, card.y, card.w, card.h, 12);
  g.clip();
  g.fillStyle = CARD_GREEN;
  g.fillRect(card.x, card.y, card.w, 30);
  g.restore();
  roundRect(g, card.x + 0.5, card.y + 0.5, card.w - 1, card.h - 1, 12);
  g.strokeStyle = PALETTE.line;
  g.lineWidth = 1;
  g.stroke();
  label(g, f, "Identification", card.x + 16, card.y + 20, PALETTE.paper);

  // Monogram where a photo would go.
  const photo = { x: card.x + 16, y: card.y + 46, w: 104, h: 134 };
  roundRect(g, photo.x, photo.y, photo.w, photo.h, 6);
  g.fillStyle = PALETTE.paper2;
  g.fill();
  const initials = profile.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("");
  g.fillStyle = CARD_GREEN;
  g.font = `600 44px ${f.serif}`;
  g.textAlign = "center";
  g.fillText(initials, photo.x + photo.w / 2, photo.y + photo.h / 2 + 15);
  g.textAlign = "left";

  const fx = photo.x + photo.w + 20;
  const fw = card.x + card.w - 16 - fx;
  label(g, f, "Name", fx, card.y + 60);
  g.fillStyle = PALETTE.ink;
  fitSize(g, profile.name, (n) => `600 ${n}px ${f.serif}`, 30, fw, 18);
  g.fillText(profile.name, fx, card.y + 90);
  label(g, f, "Role", fx, card.y + 118);
  g.fillStyle = PALETTE.ink;
  fitSize(g, profile.title, (n) => `500 ${n}px ${f.sans}`, 15, fw, 11);
  g.fillText(profile.title, fx, card.y + 137);
  label(g, f, "School", fx, card.y + 162);
  g.fillStyle = PALETTE.ink;
  fitSize(g, profile.education.school, (n) => `500 ${n}px ${f.sans}`, 15, fw, 11);
  g.fillText(profile.education.school, fx, card.y + 181);

  paragraphs(g, f, intro, card.y + card.h + 26, 600);
  for (const link of pageLinks({ kind: "about" })) linkBox(g, f, link, 16, "center");
}

/** Skills: a printed checklist, every skill ticked, grouped as on the site. */
function drawSkills(g: CanvasRenderingContext2D, f: Fonts) {
  // Notebook margin.
  g.strokeStyle = "rgba(179, 52, 31, 0.28)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(30.5, 0);
  g.lineTo(30.5, H);
  g.stroke();

  const box = { x: LEFT, y: 150, w: RIGHT - LEFT, h: H - 150 - 36 };
  const flow = flowItems(skills, box, (size) => {
    g.font = `400 ${size}px ${f.sans}`;
    return (t) => g.measureText(t).width;
  });
  const s = flow.size;
  for (const group of flow.groups) {
    g.font = `500 ${Math.round(s * 0.8)}px ${f.mono}`;
    g.fillStyle = PALETTE.accent;
    g.fillText(group.label.toUpperCase(), box.x, group.y);
    g.font = `400 ${s}px ${f.sans}`;
    for (const it of group.items) {
      const by = it.y + Math.round(s * 0.15);
      const bs = Math.round(s * 0.9);
      g.strokeStyle = PALETTE.muted;
      g.lineWidth = 1.2;
      g.strokeRect(it.x + 0.5, by + 0.5, bs, bs);
      // A pen tick, slightly past the box.
      g.strokeStyle = PALETTE.accent2;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(it.x + bs * 0.18, by + bs * 0.52);
      g.lineTo(it.x + bs * 0.42, by + bs * 0.8);
      g.lineTo(it.x + bs * 1.05, by - bs * 0.12);
      g.stroke();
      g.fillStyle = PALETTE.ink;
      g.fillText(it.text, it.x + s + Math.round(s * 0.5), it.y + s);
    }
  }
}

/** Education: school, degree, honours and activities. */
function drawEducation(g: CanvasRenderingContext2D, f: Fonts) {
  const e = profile.education;
  let y = 182;
  g.fillStyle = PALETTE.ink;
  g.font = `600 26px ${f.serif}`;
  for (const line of wrapLines(e.school, RIGHT - LEFT, (t) => g.measureText(t).width)) {
    g.fillText(line, LEFT, y);
    y += 32;
  }
  g.font = `500 17px ${f.sans}`;
  g.fillText(e.degree, LEFT, y + 2);
  y += 28;
  g.fillStyle = PALETTE.muted;
  fitSize(g, e.college, (n) => `400 ${n}px ${f.sans}`, 14, RIGHT - LEFT, 11);
  g.fillText(e.college, LEFT, y);
  y += 34;

  // Honours, with a small rosette.
  g.fillStyle = PALETTE.accent;
  g.beginPath();
  g.arc(LEFT + 8, y - 5, 7, 0, Math.PI * 2);
  g.fill();
  g.fillRect(LEFT + 3, y, 3, 9);
  g.fillRect(LEFT + 10, y, 3, 9);
  g.font = `500 15px ${f.sans}`;
  g.fillText(e.honors, LEFT + 24, y);
  y += 44;

  g.strokeStyle = PALETTE.line;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(LEFT, y - 18.5);
  g.lineTo(RIGHT, y - 18.5);
  g.stroke();
  label(g, f, "Activities", LEFT, y);
  y += 30;
  for (const a of activities) {
    if (y > H - 40) break;
    g.fillStyle = PALETTE.ink;
    fitSize(g, a.title, (n) => `600 ${n}px ${f.sans}`, 16, RIGHT - LEFT, 11);
    g.fillText(a.title, LEFT, y);
    g.fillStyle = PALETTE.muted;
    fitSize(g, a.org, (n) => `400 ${n}px ${f.sans}`, 14, RIGHT - LEFT, 11);
    g.fillText(a.org, LEFT, y + 21);
    y += 21;
    if (a.dates) {
      g.font = `400 12px ${f.mono}`;
      g.fillText(a.dates, LEFT, y + 19);
      y += 19;
    }
    y += 34;
  }
}

/** Contact: email, GitHub and LinkedIn as printed links, signed off with the name. */
function drawContact(g: CanvasRenderingContext2D, f: Fonts) {
  const links = pageLinks({ kind: "contact" });
  for (const link of links) {
    label(g, f, link.label, link.rect.x, link.rect.y - 10);
    linkBox(g, f, link, 17, "left");
  }
  const last = links[links.length - 1]?.rect;
  const y = (last ? last.y + last.h : CONTACT_ROWS.y) + 90;
  g.strokeStyle = PALETTE.line;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(LEFT, y - 40.5);
  g.lineTo(LEFT + 160, y - 40.5);
  g.stroke();
  g.fillStyle = PALETTE.ink;
  g.font = `600 24px ${f.serif}`;
  g.fillText(profile.name, LEFT, y);
  g.fillStyle = PALETTE.muted;
  g.font = `400 14px ${f.sans}`;
  g.fillText(profile.title, LEFT, y + 24);
  g.fillText(profile.tagline, LEFT, y + 44);
}

/** Prints a text page's body (below the heading pageTextures.ts draws). */
export function drawTextPage(g: CanvasRenderingContext2D, content: TextPage) {
  const f = fonts();
  g.save();
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  switch (content.kind) {
    case "about":
      drawAbout(g, f);
      break;
    case "skills":
      drawSkills(g, f);
      break;
    case "education":
      drawEducation(g, f);
      break;
    case "contact":
      drawContact(g, f);
      break;
  }
  g.restore();
}
