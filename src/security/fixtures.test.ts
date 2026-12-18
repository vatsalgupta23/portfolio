import { describe, expect, it } from "vitest";
import { isBlockedFixture, pageExtensions } from "./fixtures";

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

describe("pageExtensions", () => {
  it("only lets the .e2e.tsx fixture pages in when building with E2E=1", () => {
    expect(pageExtensions({})).toEqual(["tsx", "ts", "jsx", "js"]);
    expect(pageExtensions({ E2E: "0" })).not.toContain("e2e.tsx");
    expect(pageExtensions({ E2E: "1" })).toEqual(["e2e.tsx", "tsx", "ts", "jsx", "js"]);
  });

  it("is what next.config.ts uses", async () => {
    const { default: config } = await import("../../next.config");
    expect(config.pageExtensions).toEqual(pageExtensions(process.env));
  });
});
