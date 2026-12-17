import { expect, test } from "vitest";
import { experience, projects } from "@/data/resume";
import { validateCards } from "@/data/validate";

test("current resume data is valid", () => {
  expect(validateCards([...experience, ...projects])).toEqual([]);
});
test("rejects a card with three moves", () => {
  const bad = { ...projects[0], moves: [...projects[0].moves, projects[0].moves[0]] };
  expect(validateCards([bad])).toContain(`${bad.id}: needs exactly 2 moves`);
});
test("rejects names over 17 characters", () => {
  const bad = { ...projects[0], name: "A Very Long Card Name" };
  expect(validateCards([bad])).toContain(`${bad.id}: name longer than 17 characters`);
});
test("rejects duplicate ids", () => {
  expect(validateCards([projects[0], projects[0]])).toContain(`${projects[0].id}: duplicate id`);
});
test("rejects move text over 90 characters", () => {
  const m = { ...projects[0].moves[0], text: "x".repeat(91) };
  const bad = { ...projects[0], moves: [m, projects[0].moves[1]] };
  expect(validateCards([bad])).toContain(`${bad.id}: move "${m.name}" text longer than 90 characters`);
});
test("rejects bad bullet counts and long bullets", () => {
  const none = { ...projects[0], bullets: [] };
  expect(validateCards([none])).toContain(`${none.id}: needs 1-5 bullets`);
  const long = { ...projects[0], bullets: ["y".repeat(301)] };
  expect(validateCards([long])).toContain(`${long.id}: bullet longer than 300 characters`);
});
