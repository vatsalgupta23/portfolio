/** Measures a string at the font size in use (canvas measureText in the page art). */
export type Measure = (text: string) => number;

/** Greedy word wrap: lines no wider than `width` (a single overlong word gets a line to itself). */
export function wrapLines(text: string, width: number, measure: Measure): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export type Box = { x: number; y: number; w: number; h: number };
export type FlowItem = { text: string; x: number; y: number; w: number };
export type Flow = {
  size: number;
  groups: { label: string; y: number; items: FlowItem[] }[];
  /** Lowest y used. */
  bottom: number;
};

/** Checklist type sizes tried, largest first; the smallest is the floor. */
const SIZES = [17, 16, 15, 14, 13, 12, 11, 10, 9];

/**
 * A printed checklist: each group's label on its own line, then its items
 * (a tick box and the name) flowing left to right and wrapping. Starts at a
 * comfortable size and steps down until everything fits in `box` (at the
 * floor it may run long rather than shrink further).
 */
export function flowItems(
  groups: readonly { label: string; items: readonly string[] }[],
  box: Box,
  measureAt: (size: number) => Measure,
): Flow {
  let flow: Flow | null = null;
  for (const size of SIZES) {
    flow = layout(groups, box, size, measureAt(size));
    if (flow.bottom <= box.y + box.h) return flow;
  }
  return flow!;
}

function layout(groups: readonly { label: string; items: readonly string[] }[], box: Box, size: number, measure: Measure): Flow {
  const row = Math.round(size * 1.8);
  const tick = size + Math.round(size * 0.5); // box plus space before the name
  const gap = Math.round(size * 1.1);
  let y = box.y;
  const out: Flow["groups"] = [];
  for (const g of groups) {
    const labelY = y + size;
    y = labelY + Math.round(size * 0.7);
    let x = box.x;
    const items: FlowItem[] = [];
    for (const text of g.items) {
      const w = tick + measure(text);
      if (x > box.x && x + w > box.x + box.w) {
        x = box.x;
        y += row;
      }
      items.push({ text, x, y, w });
      x += w + gap;
    }
    y += row + Math.round(size * 0.9);
    out.push({ label: g.label, y: labelY, items });
  }
  return { size, groups: out, bottom: y - Math.round(size * 0.9) };
}
