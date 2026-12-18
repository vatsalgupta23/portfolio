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
