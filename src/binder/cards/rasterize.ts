import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { domToCanvas } from "modern-screenshot";
import type { CardData } from "@/data/resume";
import { HoloCard } from "@/components/HoloCard";
import { CardBack } from "./CardBack";
import { CARD_H, CARD_W, drawFallbackCard } from "./fallbackCanvas";
import { waitForFonts, type FontsResult } from "./fonts";
import type { Side } from "./textureCache";

/** Font and image fetches inside modern-screenshot give up after this. */
const FETCH_TIMEOUT_MS = 3000;
/** A capture that takes longer than this is abandoned for the fallback. */
const CAPTURE_TIMEOUT_MS = 10_000;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`card capture timed out after ${ms} ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

let fontWait: Promise<FontsResult> | null = null;

/**
 * Waits (once per page) for the fonts, at most 3 s. True when they loaded,
 * so modern-screenshot can embed them; false when they never arrived, in
 * which case embedding is skipped (fetching them would hang the same way)
 * and the card is captured with the fallback fonts it is already showing.
 */
async function fontsLoaded(): Promise<boolean> {
  fontWait ??= waitForFonts(3000);
  const result = await fontWait;
  return result === "ready" || document.fonts?.status === "loaded";
}

async function capture(card: CardData, side: Side, scale: number, embedFonts: boolean): Promise<HTMLCanvasElement> {
  // Offscreen, inert host inside <body> so the card inherits the page's font
  // variables and its cqw units resolve against the 300 px width.
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.inert = true;
  Object.assign(host.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: `${CARD_W}px`,
    height: `${CARD_H}px`,
    pointerEvents: "none",
  });
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    // flushSync: the DOM (and CardBack's fit-to-size layout effect) is ready
    // before the capture starts.
    flushSync(() =>
      root.render(
        side === "face" ? createElement(HoloCard, { card, static: true }) : createElement(CardBack, { card }),
      ),
    );
    const node = host.firstElementChild;
    if (!(node instanceof HTMLElement)) throw new Error("card did not render");
    const clamped = node.dataset.clamped === "true";
    const canvas = await withTimeout(
      domToCanvas(node, {
        width: CARD_W,
        height: CARD_H,
        scale,
        backgroundColor: null,
        timeout: FETCH_TIMEOUT_MS,
        ...(embedFonts ? {} : { font: false as const }),
      }),
      CAPTURE_TIMEOUT_MS,
    );
    if (canvas.width < 1 || canvas.height < 1) throw new Error("empty capture");
    canvas.dataset.source = "dom";
    if (side === "back") canvas.dataset.clamped = String(clamped);
    return canvas;
  } finally {
    root.unmount();
    host.remove();
  }
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Rasterizes a card face (the 2D site's HoloCard without its foil layers) or
 * back (CardBack) into a canvas at `scale` × 300 × 419 CSS px, after the
 * page fonts are ready or 3 s have passed (Review Focus 4: a timeout still
 * produces a texture). Captures run one
 * at a time to keep the main thread responsive. On any error, the canvas
 * fallback is returned instead, so this only rejects (with an AbortError)
 * when `signal` was aborted before the capture started, e.g. because the
 * card was evicted while it waited in the queue. The canvas's `data-source`
 * says which path produced it ("dom" or "fallback"); backs also carry
 * `data-clamped`.
 */
export function rasterizeCard(
  card: CardData,
  side: Side,
  scale = 3,
  signal?: AbortSignal,
): Promise<HTMLCanvasElement> {
  const run = async () => {
    signal?.throwIfAborted();
    const embedFonts = await fontsLoaded();
    signal?.throwIfAborted();
    try {
      return await capture(card, side, scale, embedFonts);
    } catch {
      return drawFallbackCard(card, side, scale);
    }
  };
  const result = queue.then(run, run);
  queue = result;
  return result;
}
