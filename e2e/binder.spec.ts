import { test, expect, type Page, type Route } from "@playwright/test";
import { experience, projects } from "../src/data/resume";
import { canUse3D } from "../src/binder/capability";

/** Every experience and project card, by the accessible name its button gets. */
const CARD_NAMES = [...experience, ...projects].map((c) => `${c.role} at ${c.org}`);

/** Width of the 2D site's box: ~1px when visually hidden, page width when shown. */
async function classicWidth(page: Page): Promise<number> {
  const box = await page.locator("[data-classic]").boundingBox();
  return box?.width ?? 0;
}

async function expectClassicShown(page: Page) {
  expect(await classicWidth(page)).toBeGreaterThan(300);
  const classic = page.locator("[data-classic]");
  for (const name of CARD_NAMES) {
    await expect(classic.getByRole("button", { name }).first()).toBeVisible();
  }
}

/** Skips (with a logged reason) only when the page itself says it can't do 3D. */
async function skipUnless3D(page: Page) {
  const env = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    return {
      webgl2: !!gl,
      cores: navigator.hardwareConcurrency || 4,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      saveData: !!nav.connection?.saveData,
    };
  });
  if (!canUse3D(env)) {
    const reason = `3D unavailable in this browser: ${JSON.stringify(env)}`;
    console.log(reason);
    test.skip(true, reason);
  }
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("/ shows every role visibly", async ({ page }) => {
    await page.goto("/");
    expect(await page.locator("html").getAttribute("data-view")).toBeNull();
    await expectClassicShown(page);
  });
});

test("/text shows every role visibly and has no canvas", async ({ page }) => {
  const res = await page.goto("/text");
  expect(res?.status()).toBe(200);
  expect(res!.headers()["content-security-policy"]).toContain("'nonce-");
  await page.waitForLoadState("networkidle");
  expect(await page.locator("html").getAttribute("data-view")).toBeNull();
  await expectClassicShown(page);
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("/ switches to the 3D view and mounts a canvas", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => messages.push(e.message));

  await page.goto("/");
  await skipUnless3D(page);

  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 10_000 });
  // The 2D site stays in the DOM for screen readers but is visually hidden.
  expect(await classicWidth(page)).toBeLessThanOrEqual(1);
  await expect(
    page.locator("[data-classic]").getByRole("button", { name: CARD_NAMES[0] }).first(),
  ).toBeAttached();
  await expect(page.locator("[data-classic]")).toContainText(projects[0].org);
  // The text bar is plain HTML over the canvas.
  const bar = page.getByRole("navigation", { name: "Site" });
  await expect(bar.getByRole("link", { name: "Email" })).toBeVisible();
  await expect(bar.getByRole("link", { name: "Text version" })).toHaveAttribute("href", "/text");
  // The poster fades out once the scene has drawn a frame.
  await expect(page.locator("[data-poster]")).toHaveAttribute("data-hidden", "true", { timeout: 10_000 });

  expect(messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m))).toEqual([]);
  // The <head> script edits <html> before hydration; React must accept it.
  expect(messages.filter((m) => /hydrat/i.test(m))).toEqual([]);
});

test("losing the WebGL context brings the 2D site back", async ({ page }) => {
  await page.goto("/");
  await skipUnless3D(page);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator("[data-poster]")).toHaveAttribute("data-hidden", "true", { timeout: 10_000 });

  await page.evaluate(() => {
    const gl = document.querySelector("canvas")!.getContext("webgl2");
    gl!.getExtension("WEBGL_lose_context")!.loseContext();
  });

  await expect(page.locator("html")).not.toHaveAttribute("data-view", /.*/);
  await expectClassicShown(page);
});

/**
 * Intercepts the scene chunk: chunks named in the HTML of / (script tags and
 * the RSC payload) are what the page needs to boot; any chunk fetched later
 * is the lazily loaded scene, and `onLazy` decides what happens to it.
 */
async function interceptSceneChunk(page: Page, onLazy: (route: Route) => Promise<void> | void) {
  let bootChunks: Set<string> | null = null;
  const lazy: string[] = [];
  await page.route("/", async (route) => {
    const res = await route.fetch();
    const html = await res.text();
    bootChunks = new Set(html.match(/static\/chunks\/[\w.~-]+\.js/g) ?? []);
    await route.fulfill({ response: res, body: html });
  });
  await page.route(/\/_next\/static\/chunks\/[\w.~-]+\.js/, (route) => {
    const name = route.request().url().match(/static\/chunks\/[\w.~-]+\.js/)![0];
    if (bootChunks && !bootChunks.has(name)) {
      lazy.push(name);
      return onLazy(route);
    }
    return route.continue();
  });
  return lazy;
}

test("a failed 3D chunk brings the 2D site back", async ({ page }) => {
  const aborted = await interceptSceneChunk(page, (route) => route.abort());

  await page.goto("/");
  await skipUnless3D(page);
  // The page's JS booted, so the error boundary (not the <head> watchdog,
  // which only fires when nothing mounted) did the recovery.
  await expect(page.locator("html")).toHaveAttribute("data-binder", "mounted");
  await expect(page.locator("html")).not.toHaveAttribute("data-view", /.*/, { timeout: 8_000 });
  await expect(page.locator("html")).toHaveAttribute("data-binder", "mounted");
  expect(aborted.length).toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expectClassicShown(page);
});

test("a scene chunk that never arrives brings the 2D site back", async ({ page }) => {
  test.setTimeout(45_000);
  // Hold the request open forever: no error ever reaches the error boundary.
  const held = await interceptSceneChunk(page, () => new Promise<void>(() => {}));

  await page.goto("/");
  await skipUnless3D(page);
  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
  await expect(page.locator("html")).toHaveAttribute("data-binder", "mounted");
  // BinderMount's first-frame deadline (FIRST_FRAME_DEADLINE_MS, 12 s).
  await expect(page.locator("html")).not.toHaveAttribute("data-view", /.*/, { timeout: 20_000 });
  expect(held.length).toBeGreaterThan(0);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expectClassicShown(page);
});

test("client navigation to / enters the 3D view", async ({ page }) => {
  await page.goto("/this-page-does-not-exist");
  await skipUnless3D(page);
  expect(await page.locator("html").getAttribute("data-view")).toBeNull();
  // next/link keeps the root layout, so the <head> script doesn't run again.
  await page.getByRole("link", { name: /home/i }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 10_000 });
});
