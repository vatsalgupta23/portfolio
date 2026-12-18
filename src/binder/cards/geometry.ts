import { PAGE } from "../Page";
import type { Side } from "../pageTurn";

/** Page art canvas size (pageTextures.ts draws pages at this size). */
export const PAGE_TEX = { width: 512, height: Math.round((512 * PAGE.height) / PAGE.width) } as const;

/**
 * Sleeve grid in page-texture pixels: first sleeve's top-left card corner,
 * card width and the gaps between cards. Shared by the page art (the
 * printed sleeves) and the 3D cards that lie in them.
 */
export const SLEEVE_PX = {
  x: 52,
  y: 168,
  w: 186,
  h: Math.round((186 * 88) / 63),
  gapX: 36,
  gapY: 28,
  /** Sleeve margin around a card. */
  pad: 6,
} as const;

export const SLOT_COUNT = 4;

const UX = PAGE.width / PAGE_TEX.width;
const UZ = PAGE.height / PAGE_TEX.height;

/** A card in scene units: 63 × 88 like a real trading card, on its local XY plane (front faces +z). */
export const CARD = {
  width: SLEEVE_PX.w * UX,
  height: (SLEEVE_PX.w * UX * 88) / 63,
  thickness: 0.004,
  /** Corner radius (the face's 3cqw border radius). */
  radius: SLEEVE_PX.w * UX * 0.03,
} as const;

/** Sleeve (backing) size in scene units. */
export const SLEEVE = {
  width: (SLEEVE_PX.w + 2 * SLEEVE_PX.pad) * UX,
  height: (SLEEVE_PX.h + 2 * SLEEVE_PX.pad) * UZ,
} as const;

/** Top-left corner (texture px) of sleeve `i`'s card: 2 × 2, left to right, top to bottom. */
export function slotPx(i: number): { x: number; y: number } {
  const col = i % 2;
  const row = Math.floor(i / 2);
  return {
    x: SLEEVE_PX.x + col * (SLEEVE_PX.w + SLEEVE_PX.gapX),
    y: SLEEVE_PX.y + row * (SLEEVE_PX.h + SLEEVE_PX.gapY),
  };
}

/**
 * Centre of sleeve `i` in binder space (x across, z down the page; the page
 * surface is at the spine pivot height). Left pages run x -width..0, right
 * pages 0..width; both read left to right (see Page.tsx's uv mirroring).
 */
export function slotCenter(side: Side, i: number): { x: number; z: number } {
  const { x, y } = slotPx(i);
  const origin = side === "right" ? 0 : -PAGE.width;
  return {
    x: origin + (x + SLEEVE_PX.w / 2) * UX,
    z: -PAGE.height / 2 + (y + SLEEVE_PX.h / 2) * UZ,
  };
}

export type Placement = {
  /** Distance in front of the camera. */
  distance: number;
  /** Camera-space offsets of the card's centre (x right, y up), scene units. */
  offsetX: number;
  offsetY: number;
};

/** Fractions of the viewport an inspected card may fill. */
const FIT = {
  height: 0.7,
  width: 0.9,
  /** Without details the card sits a little above centre, clear of the controls below it. */
  lift: 0.03,
  /** Wide screens with details: card centre at 29% of the width, at most 48% wide. */
  sideCenter: 0.29,
  sideWidth: 0.48,
  /** Tall screens with details: card centre 27% from the top, at most 34% tall. */
  topCenter: 0.27,
  topHeight: 0.34,
} as const;

/**
 * Where an inspected card floats: ~70% of the viewport height, narrowed to
 * 90% of the width on portrait screens. With the details panel open it moves
 * aside: left of the panel on wide screens, above it on tall ones.
 */
export function inspectPlacement({ fov, aspect, details }: { fov: number; aspect: number; details: boolean }): Placement {
  const tan = Math.tan(((fov / 2) * Math.PI) / 180);
  // Distance at which the card fills `frac` of the visible height / width.
  const forHeight = (frac: number) => CARD.height / (2 * tan * frac);
  const forWidth = (frac: number) => CARD.width / (2 * tan * aspect * frac);
  if (!details) {
    const distance = Math.max(forHeight(FIT.height), forWidth(FIT.width));
    return { distance, offsetX: 0, offsetY: FIT.lift * 2 * distance * tan };
  }
  if (aspect > 1) {
    const distance = Math.max(forHeight(FIT.height), forWidth(FIT.sideWidth));
    const visibleWidth = 2 * distance * tan * aspect;
    return { distance, offsetX: (FIT.sideCenter - 0.5) * visibleWidth, offsetY: 0 };
  }
  const distance = Math.max(forHeight(FIT.topHeight), forWidth(FIT.width));
  const visibleHeight = 2 * distance * tan;
  return { distance, offsetX: 0, offsetY: (0.5 - FIT.topCenter) * visibleHeight };
}

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * Bounding box in CSS pixels of `n` points given as NDC x/y pairs, written
 * into `out` (no allocation; called every frame).
 */
export function screenRectInto(out: Rect, ndc: ArrayLike<number>, n: number, width: number, height: number): Rect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = ((ndc[2 * i] + 1) / 2) * width;
    const y = ((1 - ndc[2 * i + 1]) / 2) * height;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  out.x = x0;
  out.y = y0;
  out.width = x1 - x0;
  out.height = y1 - y0;
  return out;
}

export function screenRect(ndc: number[], width: number, height: number): Rect {
  return screenRectInto({ x: 0, y: 0, width: 0, height: 0 }, ndc, ndc.length / 2, width, height);
}
