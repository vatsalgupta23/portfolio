import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import type { PageContent } from "./layout";
import { SECTION_LABEL } from "./pageTurn";
import { waitForFonts } from "./cards/fonts";
import { PAGE_TEX, SLEEVE_PX, slotPx, SLOT_COUNT } from "./cards/geometry";

/** The site's paper-and-ink palette (globals.css tokens). */
export const PALETTE = {
  paper: "#f8f5ee",
  paper2: "#e8e1d3",
  line: "rgba(33, 28, 20, 0.16)",
  ink: "#1d1a15",
  muted: "#6a6253",
  accent: "#b3341f",
  accent2: "#24456f",
} as const;

/** CSS font stack behind one of next/font's variables (falls back to a generic family). */
export function cssFont(variable: string, generic: string): string {
  if (typeof document === "undefined") return generic;
  const family = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return family ? `${family}, ${generic}` : generic;
}

/** Resolves when the page fonts are ready, or after `ms` (fonts may never arrive). */
export function fontsReady(ms = 3000): Promise<void> {
  return waitForFonts(ms).then(() => undefined);
}

const TEX_W = PAGE_TEX.width;
const TEX_H = PAGE_TEX.height;

/** Card corner radius as a share of its width (the face's 3cqw; geometry.ts CARD.radius). */
const CARD_CORNER = 0.03;

/** A card's printed art, by id (null while it loads). */
export type CardArt = (id: string) => CanvasImageSource | null;

function key(content: PageContent | null): string {
  if (!content) return "blank";
  return content.kind === "sleeves" ? `sleeves:${content.section}:${content.cardIds.join(",")}` : content.kind;
}

function title(content: PageContent): { heading: string; sub: string } {
  switch (content.kind) {
    case "about":
      return { heading: SECTION_LABEL.about, sub: "Who I am" };
    case "skills":
      return { heading: "Skills", sub: "About" };
    case "education":
      return { heading: "Education", sub: "Contact" };
    case "contact":
      return { heading: SECTION_LABEL.contact, sub: "Email · GitHub · LinkedIn" };
    case "sleeves":
      return {
        heading: content.header ?? SECTION_LABEL[content.section],
        sub: `${content.cardIds.length} card${content.cardIds.length === 1 ? "" : "s"}`,
      };
  }
}

function draw(canvas: HTMLCanvasElement, content: PageContent | null, cardArt?: CardArt) {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.fillStyle = PALETTE.paper;
  g.fillRect(0, 0, TEX_W, TEX_H);
  // Faint ruled lines.
  g.strokeStyle = PALETTE.line;
  g.lineWidth = 1;
  for (let y = 150; y < TEX_H - 30; y += 28) {
    g.beginPath();
    g.moveTo(40, y + 0.5);
    g.lineTo(TEX_W - 28, y + 0.5);
    g.stroke();
  }
  if (!content) return;

  const { heading, sub } = title(content);
  g.fillStyle = PALETTE.ink;
  g.font = `600 44px ${cssFont("--font-serif", "serif")}`;
  g.textBaseline = "alphabetic";
  g.fillText(heading, 44, 92);
  g.fillStyle = PALETTE.accent;
  g.fillRect(44, 108, 56, 4);
  g.fillStyle = PALETTE.muted;
  g.font = `500 18px ${cssFont("--font-mono-face", "monospace")}`;
  g.fillText(sub.toUpperCase(), 116, 116);

  if (content.kind === "sleeves") {
    // 2 × 2 sleeves (src/binder/cards/geometry.ts), each with its card's art
    // once rasterized (a type-tinted blank until then).
    const { w: cw, h: ch, pad } = SLEEVE_PX;
    for (let i = 0; i < SLOT_COUNT; i++) {
      const { x, y } = slotPx(i);
      g.fillStyle = PALETTE.paper2;
      g.fillRect(x - pad, y - pad, cw + 2 * pad, ch + 2 * pad);
      g.strokeStyle = PALETTE.line;
      g.strokeRect(x - pad - 0.5, y - pad - 0.5, cw + 2 * pad + 1, ch + 2 * pad + 1);
      const id = content.cardIds[i];
      if (id === undefined) continue;
      const image = cardArt?.(id);
      if (image) {
        // Same rounded corners as the 3D card, so nothing pops when they swap.
        g.save();
        g.beginPath();
        if (typeof g.roundRect === "function") g.roundRect(x, y, cw, ch, cw * CARD_CORNER);
        else g.rect(x, y, cw, ch);
        g.clip();
        g.drawImage(image, x, y, cw, ch);
        g.restore();
      } else {
        g.fillStyle = content.section === "projects" ? PALETTE.accent2 : PALETTE.accent;
        g.globalAlpha = 0.18;
        g.fillRect(x, y, cw, ch);
        g.globalAlpha = 1;
      }
    }
  }
}

const cache = new Map<string, CanvasTexture>();

/**
 * Placeholder page art: paper, the section heading and empty sleeves, drawn
 * on a 2D canvas (no font downloads, nothing for the CSP to block). Cached
 * per page; redrawn once the site's fonts are ready.
 */
export function placeholderPage(content: PageContent | null): Texture {
  const k = key(content);
  const hit = cache.get(k);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  draw(canvas, content);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(k, tex);
  void fontsReady().then(() => {
    if (cache.get(k) !== tex) return;
    draw(canvas, content);
    tex.needsUpdate = true;
  });
  return tex;
}

export function disposePageTextures() {
  for (const tex of cache.values()) tex.dispose();
  cache.clear();
}

type ArtEntry = { content: PageContent; canvas: HTMLCanvasElement; texture: CanvasTexture };

/**
 * Page art with the cards printed in their sleeves: what a page looks like
 * while it turns (at rest the 3D cards lie on top). Sleeve pages get their
 * own textures, redrawn in place (same Texture) when one of their cards'
 * art arrives (`refresh`); other pages are the shared placeholder art.
 */
export function createPageArt(cardArt: CardArt) {
  const entries = new Map<string, ArtEntry>();
  let live = true;

  const render = (content: PageContent | null): Texture => {
    if (content?.kind !== "sleeves") return placeholderPage(content);
    const k = key(content);
    const hit = entries.get(k);
    if (hit) return hit.texture;
    const canvas = document.createElement("canvas");
    canvas.width = TEX_W;
    canvas.height = TEX_H;
    draw(canvas, content, cardArt);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    const entry = { content, canvas, texture };
    entries.set(k, entry);
    void fontsReady().then(() => {
      if (!live || entries.get(k) !== entry) return;
      draw(canvas, content, cardArt);
      texture.needsUpdate = true;
    });
    return texture;
  };

  const refresh = (cardId: string) => {
    for (const entry of entries.values()) {
      if (entry.content.kind !== "sleeves" || !entry.content.cardIds.includes(cardId)) continue;
      draw(entry.canvas, entry.content, cardArt);
      entry.texture.needsUpdate = true;
    }
  };

  const dispose = () => {
    for (const entry of entries.values()) entry.texture.dispose();
    entries.clear();
  };

  return {
    render,
    refresh,
    dispose: () => {
      live = false;
      dispose();
    },
  };
}
