import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import type { PageContent } from "./layout";
import { SECTION_LABEL } from "./pageTurn";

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
  if (typeof document === "undefined" || !document.fonts) return Promise.resolve();
  return Promise.race([document.fonts.ready.then(() => undefined), new Promise<void>((r) => setTimeout(r, ms))]);
}

const TEX_W = 512;
const TEX_H = Math.round((TEX_W * 2.8) / 2);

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

function draw(canvas: HTMLCanvasElement, content: PageContent | null) {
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
    // Placeholder 2 × 2 sleeves (cards arrive in Task 6).
    const cw = 186;
    const ch = Math.round((cw * 88) / 63);
    for (let i = 0; i < 4; i++) {
      const x = 52 + (i % 2) * (cw + 36);
      const y = 168 + Math.floor(i / 2) * (ch + 28);
      g.fillStyle = PALETTE.paper2;
      g.fillRect(x - 6, y - 6, cw + 12, ch + 12);
      g.strokeStyle = PALETTE.line;
      g.strokeRect(x - 6.5, y - 6.5, cw + 13, ch + 13);
      if (i < content.cardIds.length) {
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
