import { pagesInOrder, type PageContent, type Section, type Spread } from "./layout";
import { currentSection, type BinderState, type Mode } from "./state";

export const SECTION_LABEL: Record<Section, string> = {
  about: "About",
  experience: "Experience",
  projects: "Projects",
  contact: "Contact",
};

/**
 * Live-region text: "Experience, page 2 of 3" (spreads in spread mode, pages
 * in single mode); "Inspecting <role>" / "Showing details for <role>" while a card is
 * out (`roleOf` names it).
 */
export function statusText(state: BinderState, spreads: Spread[], roleOf?: (cardId: string) => string | undefined): string {
  if (!state.open) return "Binder closed";
  if (state.inspecting !== null) {
    const role = roleOf?.(state.inspecting) ?? "card";
    return state.flipped ? `Showing details for ${role}` : `Inspecting ${role}`;
  }
  const total = state.mode === "spread" ? spreads.length : pagesInOrder(spreads).length;
  const at = Math.min(Math.max(state.index, 0), Math.max(0, total - 1)) + 1;
  return `${SECTION_LABEL[currentSection(state, spreads)]}, page ${at} of ${total}`;
}

export type Side = "left" | "right";
export type Resting = { left: PageContent | null; right: PageContent | null };
export type TurnPlan = Resting & {
  leaf: { side: Side; front: PageContent | null; back: PageContent | null };
};

/**
 * What lies open at an index. Single mode shows one page on the right and a
 * blank sheet on the left (off screen on a phone).
 */
export function resting(spreads: Spread[], mode: Mode, index: number): Resting {
  if (mode === "spread") {
    const s = spreads[index];
    return { left: s?.left ?? null, right: s?.right ?? null };
  }
  return { left: null, right: pagesInOrder(spreads)[index] ?? null };
}

/**
 * Turning one step from `from` in direction `dir`: the leaf that moves (its
 * front is what's visible before the turn, its back what lands on the other
 * side) and the two pages lying still underneath.
 */
export function turnPlan(spreads: Spread[], mode: Mode, from: number, dir: 1 | -1): TurnPlan {
  const now = resting(spreads, mode, from);
  const next = resting(spreads, mode, from + dir);
  if (dir === 1) {
    return { left: now.left, right: next.right, leaf: { side: "right", front: now.right, back: next.left } };
  }
  return { left: next.left, right: now.right, leaf: { side: "left", front: now.left, back: next.right } };
}

/**
 * How far (0..1) a page has turned when its outer edge is under pointer x
 * (binder space, spine at 0, pages `width` wide). The edge of a turning page
 * sits near width·cos(πt), so this inverts that.
 */
export function dragTurn(x: number, width: number, side: Side): number {
  const c = Math.min(1, Math.max(-1, (side === "right" ? x : -x) / width));
  return Math.acos(c) / Math.PI;
}

/**
 * Critically damped spring, stepped in place (no allocation). `stiffness`
 * is ω² in 1/s²; long frames are split into small steps and capped.
 */
export function springStep(s: { x: number; v: number }, target: number, dt: number, stiffness: number) {
  const w = Math.sqrt(stiffness);
  let left = Math.min(dt, 0.1);
  while (left > 0) {
    const h = Math.min(left, 1 / 240);
    s.v += (stiffness * (target - s.x) - 2 * w * s.v) * h;
    s.x += s.v * h;
    left -= h;
  }
}
