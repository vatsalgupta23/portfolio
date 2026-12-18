import { SET_TOTAL, type CardData } from "@/data/resume";
import { TYPE_COLORS } from "@/components/TypeIcon";
import { cssFont } from "../pageTextures";
import type { Side } from "./textureCache";
import { MORE_TEXT } from "./CardBack";

/** Card size in CSS px; textures are this times the scale (3 → 900 × 1257). */
export const CARD_W = 300;
export const CARD_H = 419;

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Greedy word wrap; the last allowed line gets an ellipsis if text remains. */
export function wrapLines(
  g: Pick<CanvasRenderingContext2D, "measureText">,
  text: string,
  width: number,
  maxLines = Infinity,
): string[] {
  return wrapText(g, text, width, maxLines).lines;
}

/** wrapLines, also saying whether the text was cut. */
export function wrapText(
  g: Pick<CanvasRenderingContext2D, "measureText">,
  text: string,
  width: number,
  maxLines = Infinity,
): { lines: string[]; truncated: boolean } {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (g.measureText(next).width <= width || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines) {
      let last = lines[maxLines - 1];
      while (last && g.measureText(`${last}…`).width > width) last = last.slice(0, -1);
      lines[maxLines - 1] = `${last.trimEnd()}…`;
      return { lines, truncated: true };
    }
  }
  if (line) lines.push(line);
  return { lines, truncated: false };
}

function frame(g: CanvasRenderingContext2D, card: CardData) {
  const c = TYPE_COLORS[card.type];
  const ultra = card.rarity === "Ultra Rare";
  const metal = g.createLinearGradient(0, 0, CARD_W, CARD_H);
  const stops = ultra
    ? ["#fff1b8", "#d9a628", "#fff6cf", "#b88411", "#f5d76e"]
    : ["#e8ebf2", "#b9c0cf", "#f4f6fa", "#9ea6b8", "#dfe3eb"];
  stops.forEach((s, i) => metal.addColorStop(i / (stops.length - 1), s));
  roundRect(g, 0, 0, CARD_W, CARD_H, 9);
  g.fillStyle = metal;
  g.fill();

  const inner = g.createLinearGradient(0, 10, 0, CARD_H - 10);
  inner.addColorStop(0, c.light);
  inner.addColorStop(1, c.base);
  roundRect(g, 10, 10, CARD_W - 20, CARD_H - 20, 4);
  g.fillStyle = inner;
  g.fill();
  g.lineWidth = 1.5;
  g.strokeStyle = c.dark;
  g.stroke();
}

function drawFace(g: CanvasRenderingContext2D, card: CardData) {
  const c = TYPE_COLORS[card.type];
  const display = cssFont("--font-card", "sans-serif");
  const body = cssFont("--font-body", "sans-serif");
  const ink = "#1b1d27";

  g.fillStyle = ink;
  g.font = `600 8px ${body}`;
  g.fillText(card.stage.toUpperCase(), 22, 30);

  g.font = `800 20px ${display}`;
  g.fillText(card.name, 22, 54, 190);
  g.textAlign = "right";
  g.font = `800 19px ${display}`;
  g.fillText(String(card.hp), CARD_W - 22, 54);
  g.font = `700 8px ${display}`;
  g.fillText("HP", CARD_W - 22 - g.measureText(String(card.hp)).width - 26, 54);
  g.textAlign = "left";

  // Art window: type colour with soft rings.
  const art = { x: 22, y: 66, w: CARD_W - 44, h: 150 };
  const grad = g.createRadialGradient(CARD_W / 2, art.y + art.h / 2, 8, CARD_W / 2, art.y + art.h / 2, art.w * 0.7);
  grad.addColorStop(0, c.light);
  grad.addColorStop(0.55, c.base);
  grad.addColorStop(1, c.dark);
  g.fillStyle = grad;
  g.fillRect(art.x, art.y, art.w, art.h);
  g.strokeStyle = "rgba(255,255,255,.4)";
  for (const r of [60, 42, 26]) {
    g.beginPath();
    g.arc(CARD_W / 2, art.y + art.h / 2, r, 0, Math.PI * 2);
    g.stroke();
  }

  g.font = `italic 600 9px ${body}`;
  g.fillStyle = "#3a3f4e";
  g.textAlign = "center";
  g.fillText(`${card.org} · ${card.location}`, CARD_W / 2, 230, art.w);
  g.textAlign = "left";

  let y = 256;
  for (const m of card.moves) {
    g.fillStyle = ink;
    g.font = `800 13px ${display}`;
    g.fillText(m.name, 22, y, 200);
    g.textAlign = "right";
    g.fillText(m.damage, CARD_W - 22, y);
    g.textAlign = "left";
    g.font = `400 8.5px ${body}`;
    g.fillStyle = "#2d3140";
    for (const line of wrapLines(g, m.text, CARD_W - 44, 3)) {
      y += 11;
      g.fillText(line, 22, y);
    }
    y += 22;
  }

  g.font = `600 7px ${body}`;
  g.fillStyle = "#4b5163";
  g.fillText(card.dates, 22, CARD_H - 20);
  g.textAlign = "right";
  g.fillText(`VG ${card.number}/${SET_TOTAL} ${card.rarity}`, CARD_W - 22, CARD_H - 20);
  g.textAlign = "left";
}

function drawBack(g: CanvasRenderingContext2D, card: CardData): boolean {
  const display = cssFont("--font-card", "sans-serif");
  const body = cssFont("--font-body", "sans-serif");
  const mono = cssFont("--font-mono-face", "monospace");
  const left = 22;
  const width = CARD_W - 44;
  let y = 36;

  g.fillStyle = "#1b1d27";
  g.font = `800 15px ${display}`;
  for (const line of wrapLines(g, card.role, width, 2)) {
    g.fillText(line, left, y);
    y += 17;
  }
  g.font = `600 11px ${body}`;
  g.fillStyle = "#2d3140";
  g.fillText(card.org, left, y + 1, width);
  y += 17;
  g.font = `400 9px ${mono}`;
  g.fillStyle = "#4b5163";
  g.fillText(`${card.dates} · ${card.location}`, left, y, width);
  y += 16;

  // Bullets at the 12 px floor, clamped to what fits above the stack line.
  // If any is shortened, room is kept for the "Full details" line.
  const size = 12;
  const lh = size * 1.3;
  g.font = `400 ${size}px ${body}`;
  const layout = (bottom: number) => {
    const blocks: { top: number; lines: string[] }[] = [];
    let clamped = false;
    let top = y;
    for (const b of card.bullets) {
      const room = Math.floor((bottom - top) / lh);
      if (room < 1) {
        clamped = true;
        break;
      }
      const { lines, truncated } = wrapText(g, b, width - 12, Math.min(room, 4));
      if (truncated) clamped = true;
      blocks.push({ top, lines });
      top += lines.length * lh + 4;
    }
    return { blocks, clamped };
  };
  let bullets = layout(CARD_H - 62);
  const clamped = bullets.clamped;
  if (clamped) bullets = layout(CARD_H - 76);

  g.fillStyle = "#1f2230";
  for (const { top, lines } of bullets.blocks) {
    g.beginPath();
    g.arc(left + 3, top + lh / 2 - 1, 2, 0, Math.PI * 2);
    g.fill();
    lines.forEach((line, i) => g.fillText(line, left + 12, top + (i + 1) * lh - 4));
  }
  if (clamped) {
    g.font = `italic 600 9.5px ${body}`;
    g.fillStyle = TYPE_COLORS[card.type].dark;
    g.textAlign = "right";
    g.fillText(MORE_TEXT, CARD_W - 22, CARD_H - 62);
    g.textAlign = "left";
  }
  return clamped;
}

function drawStack(g: CanvasRenderingContext2D, card: CardData) {
  const mono = cssFont("--font-mono-face", "monospace");
  const left = 22;
  const width = CARD_W - 44;
  g.font = `400 8.5px ${mono}`;
  g.fillStyle = "#3a3f4e";
  let sy = CARD_H - 46;
  for (const line of wrapLines(g, card.stack.join(", "), width, 2)) {
    g.fillText(line, left, sy);
    sy += 11;
  }
}

/**
 * A simpler card drawn with the 2D canvas API (no DOM capture, nothing the
 * CSP can block), used when rasterizing the DOM card fails so a sleeve is
 * never blank: frame and type colour, name, HP and org on the face; role,
 * org, dates, bullets and stack on the back (with "…" and the "Full
 * details when opened" line when bullets had to be shortened; the canvas
 * gets `data-clamped`).
 */
export function drawFallbackCard(card: CardData, side: Side, scale = 3): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(CARD_W * scale);
  canvas.height = Math.round(CARD_H * scale);
  canvas.dataset.source = "fallback";
  const g = canvas.getContext("2d");
  if (!g) return canvas;
  g.scale(scale, scale);
  g.textBaseline = "alphabetic";
  frame(g, card);
  if (side === "face") {
    drawFace(g, card);
  } else {
    canvas.dataset.clamped = String(drawBack(g, card));
    drawStack(g, card);
  }
  return canvas;
}
