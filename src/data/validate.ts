import type { CardData } from "./resume";

const MAX_NAME = 17;
const MAX_MOVE_TEXT = 90;
const MAX_BULLET = 300;

/** Returns human-readable problems with the card data; empty when valid. */
export function validateCards(cards: CardData[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();

  for (const c of cards) {
    if (seen.has(c.id)) problems.push(`${c.id}: duplicate id`);
    seen.add(c.id);

    if (c.name.length > MAX_NAME) problems.push(`${c.id}: name longer than ${MAX_NAME} characters`);

    if (c.moves.length !== 2) problems.push(`${c.id}: needs exactly 2 moves`);
    for (const m of c.moves) {
      if (m.text.length > MAX_MOVE_TEXT) {
        problems.push(`${c.id}: move "${m.name}" text longer than ${MAX_MOVE_TEXT} characters`);
      }
    }

    if (c.bullets.length < 1 || c.bullets.length > 5) problems.push(`${c.id}: needs 1-5 bullets`);
    if (c.bullets.some((b) => b.length > MAX_BULLET)) {
      problems.push(`${c.id}: bullet longer than ${MAX_BULLET} characters`);
    }
  }
  return problems;
}
