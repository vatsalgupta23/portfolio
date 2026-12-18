import type { CardData } from "@/data/resume";

const FILLER =
  "Designed, built and shipped an end-to-end feature with typed APIs, background jobs, retries, " +
  "observability, accessibility audits, load tests and careful documentation, then measured the " +
  "results with the team, iterated on feedback from real users over several releases and kept " +
  "the codebase tidy for whoever comes next, without breaking a single thing along the way. ";

/** 300 characters, cut at different offsets so the bullets differ. */
const bullet = (i: number) => (FILLER + FILLER).slice(i * 37, i * 37 + 300);

/** Synthetic card for the card-back overflow test: 5 bullets × 300 chars (Review Focus 5). */
export const LONG_CARD: CardData = {
  id: "e2e-long",
  number: "099",
  type: "psychic",
  stage: "Test · Fixture",
  name: "Overflow Tester",
  org: "Fixture Laboratories International",
  role: "Principal Very Long Role Title (Test Fixture)",
  hp: 999,
  location: "Nowhere, MI",
  dates: "Jan 2020 – Dec 2026",
  rarity: "Ultra Rare",
  moves: [
    { name: "Overflow", cost: ["psychic"], damage: "10", text: "Fills every pixel of the back face." },
    { name: "Clamp", cost: ["steel", "psychic"], damage: "20", text: "Cuts long text with an ellipsis." },
  ],
  weakness: "Brevity",
  resistance: "Scrolling",
  retreat: 1,
  flavor: "Exists only in the test build.",
  stack: ["TypeScript", "React", "Playwright", "Vitest", "Three.js", "WebGL", "CSS", "Node.js"],
  bullets: [0, 1, 2, 3, 4].map(bullet),
};

/** Synthetic card whose back fits at 14 px with no clamping. */
export const SHORT_CARD: CardData = {
  ...LONG_CARD,
  id: "e2e-short",
  name: "Short Tester",
  rarity: "Common",
  type: "grass",
  role: "Tester",
  org: "Fixture Labs",
  bullets: ["Wrote one short bullet.", "And another."],
  stack: ["TypeScript"],
};
