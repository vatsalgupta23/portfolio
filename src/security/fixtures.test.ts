import { describe, expect, it } from "vitest";
import { isBlockedFixture } from "./fixtures";

describe("isBlockedFixture", () => {
  it("blocks /e2e routes unless E2E=1", () => {
    expect(isBlockedFixture("/e2e/card-back", {})).toBe(true);
    expect(isBlockedFixture("/e2e", {})).toBe(true);
    expect(isBlockedFixture("/e2e/card-back", { E2E: "0" })).toBe(true);
    expect(isBlockedFixture("/e2e/card-back", { E2E: "true" })).toBe(true);
    expect(isBlockedFixture("/e2e/card-back", { E2E: "1" })).toBe(false);
  });

  it("leaves every other path alone", () => {
    expect(isBlockedFixture("/", {})).toBe(false);
    expect(isBlockedFixture("/text", {})).toBe(false);
    expect(isBlockedFixture("/e2efoo", {})).toBe(false);
  });
});
