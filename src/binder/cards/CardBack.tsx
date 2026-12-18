"use client";

import { useLayoutEffect, useRef } from "react";
import { SET_TOTAL, type CardData } from "@/data/resume";
import { TYPE_COLORS, TypeIcon } from "@/components/TypeIcon";

/** Bullet text starts at 14 px and shrinks in 0.5 px steps to a 12 px floor. */
export const BACK_FONT_MAX = 14;
export const BACK_FONT_MIN = 12;
const BACK_FONT_STEP = 0.5;
/** Most lines a bullet may take before clamping starts from this cap downwards. */
const MAX_LINES = 24;

const fits = (list: HTMLElement) => list.scrollHeight <= list.clientHeight;

/** Shown at the bottom of a back whose bullets had to be shortened. */
export const MORE_TEXT = "Full details when opened";

/** `text` cut to `length` characters at a word boundary, with a real "…". */
function cut(text: string, length: number): string {
  let head = text.slice(0, length);
  const space = head.lastIndexOf(" ");
  if (length < text.length && space > length - 16) head = head.slice(0, space);
  return `${head.replace(/[\s,;:.\u2013\u2014-]+$/, "")}\u2026`;
}

/**
 * Replaces a clamped bullet's text with the longest prefix + "…" that fits
 * its clamped height, so the cut is visible in any renderer (modern-screenshot
 * does not draw line-clamp's own ellipsis).
 */
function truncate(li: HTMLElement): void {
  const full = li.dataset.full ?? "";
  const ok = () => li.scrollHeight <= li.clientHeight;
  let lo = 0;
  let hi = full.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    li.textContent = cut(full, mid);
    if (ok()) lo = mid;
    else hi = mid - 1;
  }
  li.textContent = cut(full, lo);
}

/**
 * Makes the bullets fit the back (Review Focus 5): shrink the font from 14 px
 * to 12 px; if they still overflow, mark the back as clamped (which shows the
 * "Full details when opened" line), cap every bullet at the same number of
 * lines, lowering the cap until the list fits, hand any room left over to
 * the bullets in order a line at a time, and finally cut each overflowing
 * bullet's text to what its lines hold, ending in "…". Works on the DOM
 * directly (the bullets' text is owned here, from `data-full`) so it
 * finishes within one commit.
 */
export function fitCardBack(root: HTMLElement): void {
  const list = root.querySelector<HTMLElement>(".cb-bullets");
  if (!list) return;
  const items = [...list.querySelectorAll<HTMLElement>(":scope > li")];
  delete root.dataset.clamped;
  list.style.removeProperty("--cb-lines");
  items.forEach((li) => {
    li.textContent = li.dataset.full ?? "";
    li.style.removeProperty("--cb-lines");
  });
  for (let size = BACK_FONT_MAX; size >= BACK_FONT_MIN; size -= BACK_FONT_STEP) {
    list.style.setProperty("--cb-size", `${size}px`);
    if (fits(list)) return;
  }
  root.dataset.clamped = "true";
  let cap = MAX_LINES;
  for (; cap > 1; cap--) {
    list.style.setProperty("--cb-lines", String(cap));
    if (fits(list)) break;
  }
  list.style.setProperty("--cb-lines", String(cap));
  for (const li of items) {
    for (let n = cap + 1; n <= MAX_LINES && li.scrollHeight > li.clientHeight; n++) {
      li.style.setProperty("--cb-lines", String(n));
      if (!fits(list)) {
        li.style.setProperty("--cb-lines", String(n - 1));
        break;
      }
    }
  }
  for (const li of items) if (li.scrollHeight > li.clientHeight) truncate(li);
}

/**
 * The back of a card: same frame and type colours as the face, with the role,
 * organisation, dates · location, every bullet and the stack (the content of
 * the 2D site's detail dialog). Fixed at 300 × 419 CSS px, the size cards are
 * rasterized at.
 */
export function CardBack({ card, testId }: { card: CardData; testId?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const c = TYPE_COLORS[card.type];
  const ultra = card.rarity === "Ultra Rare";

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    fitCardBack(el);
    // Metrics change once the web fonts arrive; fit again then.
    let live = true;
    document.fonts?.ready.then(() => live && ref.current && fitCardBack(ref.current));
    return () => {
      live = false;
    };
  }, [card]);

  return (
    <div
      ref={ref}
      data-testid={testId}
      className={`tc tc-static cb ${ultra ? "tc-ultra" : ""}`}
      style={
        {
          "--type": c.base,
          "--type-light": c.light,
          "--type-dark": c.dark,
        } as React.CSSProperties
      }
    >
      <div className="tc-body">
        <div className="tc-inner cb-inner">
          <div className="cb-head">
            <div className="cb-titles">
              <p className="cb-role">{card.role}</p>
              <p className="cb-org">{card.org}</p>
            </div>
            <TypeIcon type={card.type} className="tc-energy-lg" />
          </div>
          <p className="cb-meta">
            {card.dates} · {card.location}
          </p>
          <ul className="cb-bullets">
            {/* Text is set (and shortened if needed) by fitCardBack from data-full. */}
            {card.bullets.map((b, i) => (
              <li key={i} data-full={b} />
            ))}
          </ul>
          <p className="cb-more">{MORE_TEXT}</p>
          <p className="cb-stack">{card.stack.join(", ")}</p>
          <div className="tc-footer">
            <span>{card.name}</span>
            <span>
              VG {card.number}/{SET_TOTAL} {ultra ? "★★" : "★"} {card.rarity}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
