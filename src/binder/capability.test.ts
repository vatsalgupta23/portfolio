import { describe, expect, it } from "vitest";
import { canUse3D, type CapabilityEnv } from "./capability";
import { VIEW_SCRIPT } from "../app/view-script";

const capable: CapabilityEnv = { webgl2: true, cores: 8, reducedMotion: false, saveData: false };

describe("canUse3D", () => {
  it("allows a capable device", () => {
    expect(canUse3D(capable)).toBe(true);
  });

  it("refuses without WebGL2", () => {
    expect(canUse3D({ ...capable, webgl2: false })).toBe(false);
  });

  it("refuses with 2 or fewer cores", () => {
    expect(canUse3D({ ...capable, cores: 2 })).toBe(false);
    expect(canUse3D({ ...capable, cores: 1 })).toBe(false);
    expect(canUse3D({ ...capable, cores: 3 })).toBe(true);
  });

  it("refuses when the visitor asked to save data", () => {
    expect(canUse3D({ ...capable, saveData: true })).toBe(false);
  });

  it("still allows 3D under reduced motion (it only changes animation)", () => {
    expect(canUse3D({ ...capable, reducedMotion: true })).toBe(true);
  });
});

/**
 * Runs VIEW_SCRIPT against a fake browser and returns the view it set.
 * The script reads only the globals passed in here.
 */
function runViewScript(
  env: CapabilityEnv,
  pathname = "/",
  timers: Array<() => void> = [],
  dataset: Record<string, string> = {},
): string | undefined {
  const document = {
    documentElement: { dataset },
    createElement: () => ({
      getContext: (kind: string) =>
        kind === "webgl2" && env.webgl2
          ? { getExtension: () => ({ loseContext: () => undefined }) }
          : null,
    }),
  };
  const navigator = {
    hardwareConcurrency: env.cores,
    connection: { saveData: env.saveData },
  };
  const window = {
    matchMedia: () => ({ matches: env.reducedMotion }),
  };
  const location = { pathname };
  // Test-only evaluation of the inline script string in a sandboxed scope.
  const setTimeout = (fn: () => void) => timers.push(fn);
  const run = new Function("window", "document", "navigator", "location", "setTimeout", VIEW_SCRIPT);
  run(window, document, navigator, location, setTimeout);
  return dataset.view;
}

describe("VIEW_SCRIPT", () => {
  it("contains no eval or Function constructor", () => {
    expect(VIEW_SCRIPT).not.toMatch(/\beval\b/);
    expect(VIEW_SCRIPT).not.toMatch(/Function\(/);
  });

  it.each([
    capable,
    { ...capable, webgl2: false },
    { ...capable, cores: 2 },
    { ...capable, saveData: true },
    { ...capable, reducedMotion: true },
  ])("applies the same rules as canUse3D (%o)", (env) => {
    expect(runViewScript(env) === "3d").toBe(canUse3D(env));
  });

  it("only switches the home page", () => {
    expect(runViewScript(capable, "/text")).toBeUndefined();
  });

  it("never throws when probing fails", () => {
    const document = {
      documentElement: { dataset: {} as Record<string, string> },
      createElement: () => {
        throw new Error("blocked");
      },
    };
    const run = new Function("window", "document", "navigator", "location", "setTimeout", VIEW_SCRIPT);
    expect(() => run({}, document, {}, { pathname: "/" }, () => 0)).not.toThrow();
    expect(document.documentElement.dataset.view).toBeUndefined();
  });

  it("falls back to 2D if the page's JavaScript never mounts the binder", () => {
    const timers: Array<() => void> = [];
    const dataset: Record<string, string> = {};
    expect(runViewScript(capable, "/", timers, dataset)).toBe("3d");
    expect(timers).toHaveLength(1);
    timers[0]();
    expect(dataset.view).toBeUndefined();
    // A late BinderMount must not switch back to 3D.
    expect(dataset.binder).toBe("timeout");
  });

  it("keeps 3D once the binder has mounted", () => {
    const timers: Array<() => void> = [];
    const dataset: Record<string, string> = {};
    runViewScript(capable, "/", timers, dataset);
    dataset.binder = "mounted";
    timers[0]();
    expect(dataset.view).toBe("3d");
  });
});
