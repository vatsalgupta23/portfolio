import { test, expect, type Page, type Route } from "@playwright/test";
import { experience, profile, projects } from "../src/data/resume";
import { buildSpreads, pagesInOrder, sectionStart } from "../src/binder/layout";
import { slotPx, SLEEVE_PX, PAGE_TEX } from "../src/binder/cards/geometry";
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

  await pauseSlowWatch(page);
  await page.goto("/");
  await skipUnless3D(page);

  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
  // Same budget as open3D(): the scene chunk can be slow to arrive while other workers render.
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 15_000 });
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
  // Paused, so the fallback below can only come from the lost context.
  await pauseSlowWatch(page);
  await page.goto("/");
  await skipUnless3D(page);
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator("[data-poster]")).toHaveAttribute("data-hidden", "true", { timeout: 10_000 });

  // Focus a binder control: it disappears with the 3D view, so focus must move to the 2D site.
  await page.getByRole("button", { name: "Next page" }).focus();
  await page.evaluate(() => {
    const gl = document.querySelector("canvas")!.getContext("webgl2");
    gl!.getExtension("WEBGL_lose_context")!.loseContext();
  });

  await expect(page.locator("html")).not.toHaveAttribute("data-view", /.*/);
  await expectClassicShown(page);
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("[data-classic]"))).toBe(true);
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
  await pauseSlowWatch(page);
  await page.goto("/this-page-does-not-exist");
  await skipUnless3D(page);
  expect(await page.locator("html").getAttribute("data-view")).toBeNull();
  // next/link keeps the root layout, so the <head> script doesn't run again.
  await page.getByRole("link", { name: /home/i }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 10_000 });
});

/**
 * Activates a section tab through its HTML mirror. On desktop the mirrors are
 * visually hidden (the 3D tabs are what's seen), so use them like a keyboard user.
 */
async function pressTab(page: Page, name: string) {
  const tab = page.getByRole("navigation", { name: "Binder sections" }).getByRole("button", { name });
  await tab.focus();
  await page.keyboard.press("Enter");
}

/** Every 3D test ends by checking the 3D view is still up (nothing fell back mid-test). */
async function expectStill3D(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
}

/**
 * Waits until the scene has drawn and the binder's HTML controls are up.
 * SwiftShader is genuinely below the 24 fps floor, so the slow-fallback
 * watch is paused (pauseSlowWatch) unless a test is about that watch
 * (`slowWatch: true`): a test's timing must not depend on how loaded the
 * machine is.
 */
async function open3D(page: Page, { slowWatch = false }: { slowWatch?: boolean } = {}) {
  if (!slowWatch) await pauseSlowWatch(page);
  await page.goto("/");
  await skipUnless3D(page);
  await expect(page.locator("html")).toHaveAttribute("data-view", "3d");
  await expect(page.locator("[data-poster]")).toHaveAttribute("data-hidden", "true", { timeout: 15_000 });
}

test("binder controls open, turn and jump between sections", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => messages.push(e.message));

  await open3D(page);
  const status = page.locator("[data-binder-status]");
  await expect(status).toHaveAttribute("aria-live", "polite");

  await page.getByRole("button", { name: "Open binder" }).click();
  await expect(status).toHaveText(/^About, page 1 of \d+$/);

  await page.keyboard.press("ArrowRight");
  await expect(status).toHaveText(/^Experience, page 2 of \d+$/);

  await pressTab(page, "Projects");
  await expect(status).toHaveText(/^Projects, page \d+ of \d+$/);

  await pressTab(page, "About");
  await expect(status).toHaveText(/^About, page 1 of \d+$/);
  await page.keyboard.press("ArrowLeft");
  await expect(status).toHaveText(/^About, page 1 of \d+$/);

  // The on-screen arrows do the same as the keys.
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(status).toHaveText(/^Experience, page 2 of \d+$/);
  await page.getByRole("button", { name: "Previous page" }).click();
  await expect(status).toHaveText(/^About, page 1 of \d+$/);

  // Still in the 3D view, and nothing tripped the CSP.
  await expectStill3D(page);
  expect(messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m))).toEqual([]);
});

test("binder tabs only exist for sections with pages", async ({ page }) => {
  await open3D(page);
  const sections = page.getByRole("navigation", { name: "Binder sections" });
  const names = await sections.getByRole("button").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  const expected = ["About"];
  if (experience.length) expected.push("Experience");
  if (projects.length) expected.push("Projects");
  expected.push("Contact");
  expect(names).toEqual(expected);
  await expectStill3D(page);
});

test("keyboard focus only lands on visible elements in the 3D view", async ({ page }) => {
  await open3D(page);
  const viewport = page.viewportSize()!;
  const seen = new Set<string>();
  for (let i = 0; i < 18; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect();
      return {
        id: `${el.tagName} ${el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 40)}`,
        shown: el.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
      };
    });
    if (!focused) continue; // wrapped past the end of the document
    seen.add(focused.id);
    expect(focused.shown, focused.id).toBe(true);
    expect(focused.w, focused.id).toBeGreaterThan(1);
    expect(focused.h, focused.id).toBeGreaterThan(1);
    expect(focused.x, focused.id).toBeGreaterThanOrEqual(0);
    expect(focused.y, focused.id).toBeGreaterThanOrEqual(0);
    expect(focused.x + focused.w, focused.id).toBeLessThanOrEqual(viewport.width);
    expect(focused.y + focused.h, focused.id).toBeLessThanOrEqual(viewport.height);
  }
  expect([...seen]).toContain("BUTTON Open binder");
  expect([...seen]).toContain("A Email");
  expect([...seen]).toContain("BUTTON Projects");
  await expectStill3D(page);

  // Falling back restores the 2D site's own tab order.
  await page.evaluate(() => {
    document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(page.locator("html")).not.toHaveAttribute("data-view", /.*/);
  await expect(page.locator("[data-binder-tabindex]")).toHaveCount(0);
  await expect(page.locator("[data-classic] :is(a, button)[tabindex]")).toHaveCount(0);
});

test("reduced motion still turns pages", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open3D(page);
  const status = page.locator("[data-binder-status]");
  await page.getByRole("button", { name: "Open binder" }).click();
  await expect(status).toHaveText(/^About, page 1 of \d+$/);
  await page.keyboard.press("ArrowRight");
  await expect(status).toHaveText(/^Experience, page 2 of \d+$/);
  await expectStill3D(page);
});

test("a portrait phone shows one page at a time", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open3D(page);
  const status = page.locator("[data-binder-status]");
  await page.getByRole("button", { name: "Open binder" }).click();
  await expect(status).toHaveText(/^About, page 1 of \d+$/);
  const total = Number((await status.textContent())!.match(/of (\d+)/)![1]);
  await page.getByRole("button", { name: "Next page" }).click();
  // Single-page mode: the second page is Skills, still the About section.
  await expect(status).toHaveText(`About, page 2 of ${total}`);
  // Phones: the HTML tab bar is the visible tab control.
  await page.getByRole("navigation", { name: "Binder sections" }).getByRole("button", { name: "Projects" }).click();
  await expect(status).toHaveText(/^Projects, page \d+ of \d+$/);
  await expectStill3D(page);
});

test("opening the binder keeps keyboard focus on a binder control", async ({ page }) => {
  await open3D(page);
  const prev = page.getByRole("button", { name: "Previous page" });
  const next = page.getByRole("button", { name: "Next page" });
  // Closed: both arrows are marked unavailable (but stay focusable).
  await expect(prev).toHaveAttribute("aria-disabled", "true");
  await expect(next).toHaveAttribute("aria-disabled", "true");

  await page.getByRole("button", { name: "Open binder" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Open binder" })).toHaveCount(0);
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-disabled", "false");
  await expect(prev).toHaveAttribute("aria-disabled", "true");

  // At the last spread Next is unavailable but keeps focus.
  await pressTab(page, "Contact");
  await next.focus();
  await expect(next).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(next).toBeFocused();
  await expectStill3D(page);
});

// @serial: frame-rate dependent, so it runs alone (playwright.config.ts).
test("a device too slow for the scene even degraded falls back to the 2D site", { tag: "@serial" }, async ({ page }) => {
  test.setTimeout(120_000);
  const console_ = watchConsole(page);
  const warnings: string[] = [];
  page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
  await open3D(page, { slowWatch: true });
  await page.getByRole("button", { name: "Next page" }).focus();

  // Real slowness: a moderate CPU throttle keeps the scene under 24 fps.
  // However slow the frames get, SlowWatch counts the time (a long gap while
  // the tab is visible is a slow frame, not a pause).
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 5 });

  // PerformanceMonitor degrades first (2.5 s windows), then SlowWatch measures 5 s.
  await expect(page.locator("html")).not.toHaveAttribute("data-view", /.*/, { timeout: 90_000 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  expect(warnings.some((w) => /too slow/.test(w))).toBe(true);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expectClassicShown(page);
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("[data-classic]"))).toBe(true);
  console_.check();
});

/**
 * Pauses the slow-fallback watch for this page by making the tab report
 * itself hidden (SlowWatch pauses while document.hidden). Test-only headroom
 * under SwiftShader; rendering itself carries on.
 */
async function pauseSlowWatch(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Document.prototype, "hidden", { configurable: true, get: () => true });
    Object.defineProperty(Document.prototype, "visibilityState", { configurable: true, get: () => "hidden" });
  });
}

/** Collects console messages and page errors; `check()` asserts no CSP report and no error. */
function watchConsole(page: Page) {
  const messages: string[] = [];
  const errors: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  return {
    check() {
      expect(messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m))).toEqual([]);
      expect(errors).toEqual([]);
    },
  };
}

/**
 * Card tests get extra time: under SwiftShader a card capture can hold the
 * main thread for seconds, so input waits that long to be handled.
 */
const CARD_TEST_TIMEOUT = 60_000;
const cardExpect = expect.configure({ timeout: 15_000 });

/** Opens the binder on the Experience spread. */
async function openExperience(page: Page, options?: { slowWatch?: boolean }) {
  await open3D(page, options);
  await page.getByRole("button", { name: "Open binder" }).click();
  await pressTab(page, "Experience");
  await expect(page.locator("[data-binder-status]")).toHaveText(/^Experience, page \d+ of \d+$/);
}

/**
 * Waits until the page has drawn what the last input did, as a user would
 * before clicking what they see. Under SwiftShader a card capture can hold
 * the main thread (and frames) for seconds; clicks during it hit the last
 * drawn scene, as they should.
 */
async function drawn(page: Page) {
  const frames = () => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await frames();
  await page.waitForTimeout(300); // reduced-motion fades are 200 ms or less
  await frames();
}

/** The spread openExperience() lands on, from the same layout the binder uses. */
const SPREADS = buildSpreads(experience, projects);
const EXPERIENCE_SPREAD = SPREADS[sectionStart(SPREADS, "experience")];

/**
 * A point in the outer margin of the Experience spread's right-hand page, at
 * the height of its first card: right of the second sleeve column, so it's
 * empty however many cards the page holds. Measured from that card's focus
 * button (texture px → screen px by the card's on-screen width), once the
 * binder has stopped moving (it slides as it opens and the camera settles).
 */
async function rightPageMargin(page: Page) {
  const right = EXPERIENCE_SPREAD.right;
  if (right?.kind !== "sleeves" || right.cardIds.length === 0) {
    throw new Error(`the Experience spread's right page has no cards to measure from: ${JSON.stringify(right)}`);
  }
  const card = [...experience, ...projects].find((c) => c.id === right.cardIds[0])!;
  const button = await landedCardButton(page, card);
  const measure = async () => {
    const box = (await button.boundingBox())!;
    const scale = box.width / SLEEVE_PX.w;
    // Between the second column's sleeve edge and the page edge.
    const marginX = slotPx(1).x + SLEEVE_PX.w + SLEEVE_PX.pad + (PAGE_TEX.width - slotPx(1).x - SLEEVE_PX.w - SLEEVE_PX.pad) / 3;
    return { x: box.x + (marginX - slotPx(0).x) * scale, y: box.y + box.height / 2 };
  };
  let last = await measure();
  for (let i = 0; i < 20; i++) {
    await drawn(page);
    const now = await measure();
    if (Math.abs(now.x - last.x) < 1 && Math.abs(now.y - last.y) < 1) return now;
    last = now;
  }
  throw new Error(`the binder never settled: last margin point ${JSON.stringify(last)}`);
}

const cardButton = (page: Page, card: { role: string; org: string }) =>
  page.getByRole("button", { name: `${card.role} at ${card.org}, open card`, exact: true });

/** A card's focus button, once its card has landed on screen (it's hidden until then). */
async function landedCardButton(page: Page, card: { role: string; org: string }) {
  const button = cardButton(page, card);
  await cardExpect(button).toBeVisible({ timeout: 20_000 });
  return button;
}

test("a card's focus button inspects, flips and returns it", async ({ page }) => {
  test.setTimeout(CARD_TEST_TIMEOUT);
  const console_ = watchConsole(page);
  await pauseSlowWatch(page);
  await openExperience(page);
  const status = page.locator("[data-binder-status]");
  const first = experience[0];

  const button = await landedCardButton(page, first);
  await button.focus();
  await cardExpect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await cardExpect(status).toHaveText(`Inspecting ${first.role}`);
  const flip = page.getByRole("button", { name: "Flip card" });
  await cardExpect(flip).toBeFocused();
  await expect(flip).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await cardExpect(status).toHaveText(`Showing details for ${first.role}`);
  const flipBack = page.getByRole("button", { name: "Flip back" });
  await expect(flipBack).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(`#${await flipBack.getAttribute("aria-controls")}`)).toBeVisible();
  await page.keyboard.press("Escape");
  await cardExpect(status).toHaveText(/^Experience, page \d+ of \d+$/);
  // Focus goes back to the card it came from.
  await cardExpect(cardButton(page, first)).toBeFocused();

  await expectStill3D(page);
  console_.check();
});

test("a flipped card shows its full details in a readable panel", async ({ page }) => {
  test.setTimeout(CARD_TEST_TIMEOUT);
  const console_ = watchConsole(page);
  await pauseSlowWatch(page);
  await openExperience(page);
  const card = experience.find((c) => c.id === "delta-dental")!;
  await (await landedCardButton(page, card)).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Flip card" }).click();

  const panel = page.getByRole("region", { name: `${card.role} details` });
  await cardExpect(panel).toBeVisible();
  await cardExpect(panel.getByRole("heading", { name: card.role })).toBeVisible();
  await cardExpect(panel).toContainText(card.org);
  await cardExpect(panel).toContainText(card.dates);
  await cardExpect(panel).toContainText(card.location);
  for (const bullet of card.bullets) {
    await cardExpect(panel.getByText(bullet, { exact: true })).toBeVisible();
  }
  await cardExpect(panel).toContainText(card.stack.join(", "));
  // The panel sits beside the card, not over it: the card's centre stays uncovered.
  const box = (await panel.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThan(viewport.width / 2);

  await page.getByRole("button", { name: "Back to binder" }).click();
  await cardExpect(panel).toHaveCount(0);
  await expectStill3D(page);
  console_.check();
});

// @serial: runs with the slow-fallback watch live, so it must finish before
// SwiftShader's (correct) fallback; alone, it has the CPU to itself.
test("clicking a card inspects it and the page margin still turns the page", { tag: "@serial" }, async ({ page }) => {
  // Waits for every capture in flight before each click (see drawn()).
  test.setTimeout(90_000);
  const console_ = watchConsole(page);
  // No slow-watch pause: card loading must not count as slowness. Pages land
  // at once (no turn animation to wait for at SwiftShader's frame rate);
  // hit-testing is the same.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openExperience(page, { slowWatch: true });
  const status = page.locator("[data-binder-status]");
  const before = (await status.textContent())!;
  const card = experience[0];
  // The hidden focus button sits over the card's projected rect once the page has landed.
  const box = (await (await landedCardButton(page, card)).boundingBox())!;
  expect(box.width).toBeGreaterThan(20);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await cardExpect(status).toHaveText(`Inspecting ${card.role}`);
  await drawn(page);
  // Clicking the card again flips it; clicking the dimmed backdrop puts it back.
  await page.mouse.click(page.viewportSize()!.width / 2, page.viewportSize()!.height / 2);
  await cardExpect(status).toHaveText(`Showing details for ${card.role}`);
  await drawn(page);
  await page.mouse.click(8, page.viewportSize()!.height / 2);
  await cardExpect(status).toHaveText(before);

  // Outer margin of the right-hand page (beside its top sleeves): a click there turns the page.
  // (rightPageMargin waits for the page to be drawn and still.)
  const margin = await rightPageMargin(page);
  await page.mouse.click(margin.x, margin.y);
  await cardExpect(status).not.toHaveText(before);
  await expectStill3D(page);
  console_.check();
});

// @serial: a drag spans several frames, and under parallel SwiftShader load a
// card capture can hold them for seconds; alone it has the CPU to itself.
test("dragging across an empty part of a sleeve page turns it", { tag: "@serial" }, async ({ page }) => {
  // Waits for every capture in flight before each drag step (see drawn()).
  test.setTimeout(90_000);
  const console_ = watchConsole(page);
  await pauseSlowWatch(page);
  await openExperience(page);
  const status = page.locator("[data-binder-status]");
  const before = (await status.textContent())!;
  // The right page's outer margin is empty whatever the card count (no skip).
  // Like a user, start once the page has drawn and stopped moving.
  const start = await rightPageMargin(page);
  const viewport = page.viewportSize()!;
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await drawn(page);
  // Drag the page edge over the spine onto the left page, then let go. Each
  // step waits for a frame, so a capture can't fold the drag into one event.
  const end = viewport.width * 0.25;
  for (let i = 1; i <= 4; i++) {
    await page.mouse.move(start.x + ((end - start.x) * i) / 4, start.y);
    await drawn(page);
  }
  await page.mouse.up();
  await cardExpect(status).not.toHaveText(before);
  await expectStill3D(page);
  console_.check();
});

test("reduced motion inspects and flips cards", async ({ page }) => {
  test.setTimeout(CARD_TEST_TIMEOUT);
  const console_ = watchConsole(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pauseSlowWatch(page);
  await openExperience(page);
  const status = page.locator("[data-binder-status]");
  const card = experience[1] ?? experience[0];
  await (await landedCardButton(page, card)).focus();
  await page.keyboard.press("Enter");
  await cardExpect(status).toHaveText(`Inspecting ${card.role}`);
  await page.getByRole("button", { name: "Next card" }).click();
  const next = [...experience, ...projects][[...experience, ...projects].indexOf(card) + 1];
  await cardExpect(status).toHaveText(`Inspecting ${next.role}`);
  await page.keyboard.press("Escape");
  await cardExpect(status).toHaveText(/^(Experience|Projects), page \d+ of \d+$/);
  await expectStill3D(page);
  console_.check();
});

test("an inspected project's repo and live links are real links, flipped or not", async ({ page }) => {
  test.setTimeout(CARD_TEST_TIMEOUT);
  const console_ = watchConsole(page);
  // Picked from the data, never hard-coded: the owner's routine adds projects.
  const card = projects.find((p) => p.links?.repo || p.links?.live);
  if (!card) throw new Error("no project in src/data/resume.ts has links: this test needs one");
  const expected: [string, string][] = [];
  if (card.links?.repo) expected.push(["Code on GitHub", card.links.repo]);
  if (card.links?.live) expected.push(["Live site", card.links.live]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await pauseSlowWatch(page);
  await open3D(page);
  const status = page.locator("[data-binder-status]");
  await page.getByRole("button", { name: "Open binder" }).click();
  await pressTab(page, "Projects");
  await expect(status).toHaveText(/^Projects, page \d+ of \d+$/);
  // Turn to the spread that holds this card.
  const target = SPREADS.findIndex((s) =>
    [s.left, s.right].some((p) => p?.kind === "sleeves" && p.cardIds.includes(card.id)),
  );
  for (let i = sectionStart(SPREADS, "projects"); i < target; i++) {
    await page.getByRole("button", { name: "Next page" }).click();
  }
  await (await landedCardButton(page, card)).focus();
  await page.keyboard.press("Enter");
  await cardExpect(status).toHaveText(`Inspecting ${card.role}`);

  const expectLinks = async (scope: ReturnType<Page["locator"]>) => {
    await expect(scope.getByRole("link")).toHaveCount(expected.length);
    for (const [name, href] of expected) {
      const link = scope.getByRole("link", { name, exact: true });
      await expect(link).toHaveAttribute("href", href);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
      await expect(link).toBeVisible();
    }
  };
  // In the inspector controls, without flipping.
  await expectLinks(page.getByRole("group", { name: "Inspected card" }));
  // And in the flipped card's details panel.
  await page.getByRole("button", { name: "Flip card" }).click();
  await expectLinks(page.getByRole("region", { name: `${card.role} details` }));
  await expectStill3D(page);
  console_.check();
});

test("turning the page from a focused card or printed link keeps focus on a binder control", async ({ page }) => {
  test.setTimeout(CARD_TEST_TIMEOUT);
  const console_ = watchConsole(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pauseSlowWatch(page);
  const focusedControl = () =>
    page.evaluate(() => {
      const el = document.activeElement;
      return {
        body: !el || el === document.body,
        control: !!el?.closest(".binder-controls"),
        label: el?.getAttribute("aria-label") ?? null,
      };
    });

  // A card's focus button: its page turns away under it.
  await openExperience(page);
  const status = page.locator("[data-binder-status]");
  const before = (await status.textContent())!;
  const button = await landedCardButton(page, experience[0]);
  await button.focus();
  await cardExpect(button).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await cardExpect(status).not.toHaveText(before);
  expect(await focusedControl()).toEqual({ body: false, control: true, label: "Next page" });

  // A printed link's mirror on the Contact page, turning backwards.
  await pressTab(page, "Contact");
  await expect(status).toHaveText(/^Contact, page \d+ of \d+$/);
  const email = pageLinksNav(page).getByRole("link", { name: /^Email / });
  await cardExpect(email).toBeVisible();
  await email.focus();
  await page.keyboard.press("ArrowLeft");
  await cardExpect(status).not.toHaveText(/^Contact/);
  expect(await focusedControl()).toEqual({ body: false, control: true, label: "Previous page" });
  await expectStill3D(page);
  console_.check();
});

/* ---------- Text pages and their links (Task 7) ---------- */

/** The printed links on the open pages, mirrored as real links. */
const pageLinksNav = (page: Page) => page.getByRole("navigation", { name: "Links on this page" });

/** Pages in single (phone) mode, from the same layout the binder uses. */
const SINGLE_PAGES = pagesInOrder(buildSpreads(experience, projects)).length;

async function expectResumeLinks(page: Page, names: { email: RegExp; github: RegExp; linkedin: RegExp }) {
  const nav = pageLinksNav(page);
  const expected: [RegExp, string][] = [
    [names.email, `mailto:${profile.email}`],
    [names.github, profile.github],
    [names.linkedin, profile.linkedin],
  ];
  await expect(nav.getByRole("link")).toHaveCount(expected.length);
  for (const [name, href] of expected) {
    const link = nav.getByRole("link", { name });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
}

test("the About and Contact pages mirror their printed links as real, focusable links", async ({ page }) => {
  const console_ = watchConsole(page);
  // Pages land at once (no multi-page flip to sit through at SwiftShader's frame rate).
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pauseSlowWatch(page);
  await open3D(page);
  const status = page.locator("[data-binder-status]");
  await page.getByRole("button", { name: "Open binder" }).click();
  await expect(status).toHaveText(/^About, page 1 of \d+$/);
  await expectResumeLinks(page, { email: /^Email$/, github: /^GitHub$/, linkedin: /^LinkedIn$/ });

  // Keyboard: the mirror shows where the printed link is, inside the viewport.
  const github = pageLinksNav(page).getByRole("link", { name: "GitHub" });
  await cardExpect(github).toBeVisible();
  await github.focus();
  await expect(github).toBeFocused();
  const box = (await github.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.width).toBeGreaterThan(10);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(await github.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");

  await pressTab(page, "Contact");
  await expect(status).toHaveText(/^Contact, page \d+ of \d+$/);
  await expectResumeLinks(page, { email: /^Email /, github: /^GitHub /, linkedin: /^LinkedIn / });

  // The owner keeps the phone number private.
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  await expectStill3D(page);
  console_.check();
});

test(`a 375 × 812 phone reads "About, page 1 of ${SINGLE_PAGES}" and turns to Skills`, async ({ page }) => {
  const console_ = watchConsole(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await pauseSlowWatch(page);
  await open3D(page);
  const status = page.locator("[data-binder-status]");
  await page.getByRole("button", { name: "Open binder" }).click();
  await expect(status).toHaveText(`About, page 1 of ${SINGLE_PAGES}`);
  await expect(pageLinksNav(page).getByRole("link")).toHaveCount(3);
  await page.keyboard.press("ArrowRight");
  await expect(status).toHaveText(`About, page 2 of ${SINGLE_PAGES}`);
  // Skills prints no links.
  await expect(pageLinksNav(page).getByRole("link")).toHaveCount(0);
  await expectStill3D(page);
  console_.check();
});

test("tapping a printed link opens it in a new tab without turning the page", async ({ page, context }) => {
  test.setTimeout(CARD_TEST_TIMEOUT);
  const console_ = watchConsole(page);
  await context.route(/^https:\/\/(www\.)?(github|linkedin)\.com\//, (route) =>
    route.fulfill({ contentType: "text/plain", body: "stub" }),
  );
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pauseSlowWatch(page);
  await open3D(page);
  const status = page.locator("[data-binder-status]");
  await page.getByRole("button", { name: "Open binder" }).click();
  await expect(status).toHaveText(`About, page 1 of ${SINGLE_PAGES}`);

  // The mirror sits over the printed link; the click itself goes to the canvas.
  const link = pageLinksNav(page).getByRole("link", { name: "LinkedIn" });
  await cardExpect(link).toBeVisible();
  await drawn(page);
  const box = (await link.boundingBox())!;
  const popup = context.waitForEvent("page");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const opened = await popup;
  await cardExpect.poll(() => opened.url()).toBe(profile.linkedin);
  // Opened with noopener: the new tab can't reach back to the binder.
  expect(await opened.evaluate(() => window.opener)).toBeNull();
  await opened.close();
  await drawn(page);
  await expect(status).toHaveText(`About, page 1 of ${SINGLE_PAGES}`);
  await expectStill3D(page);
  console_.check();
});
