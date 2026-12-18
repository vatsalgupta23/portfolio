import { test, expect } from "@playwright/test";

test("home page sends a nonce CSP and the security headers", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  const headers = res!.headers();

  const csp = headers["content-security-policy"];
  expect(csp).toContain("'nonce-");
  expect(csp).not.toContain("unsafe-eval");
  expect(headers["strict-transport-security"]).toBe("max-age=63072000; includeSubDomains; preload");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toBe(
    "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  );

  // The nonce must be fresh for every request.
  const again = await page.request.get("/");
  expect(again.headers()["content-security-policy"]).not.toBe(csp);
});

test("home page loads with no CSP violations and inline styles applied", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => messages.push(e.message));

  await page.goto("/");
  await page.waitForLoadState("networkidle");

  // With WebGL the 2D site is only visually hidden (the 3D view is up), so
  // check it is in the DOM rather than on screen.
  const firstCard = page.locator("#experience .tc").first();
  await expect(firstCard).toBeAttached();

  // The type banner's gradient uses --type vars from the card's inline style
  // attribute; if style-src blocked it, background-image would be "none".
  const banner = firstCard.locator(".tc-stage");
  const bg = await banner.evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(bg).toContain("linear-gradient");
  expect(bg).toContain("rgb");

  // Fonts (next/font, self-hosted) loaded.
  const fontsOk = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((f) => f.status === "loaded");
  });
  expect(fontsOk).toBe(true);

  // Scripts ran under the nonce: in the 3D view the lazily loaded scene
  // chunk mounted its canvas; in the 2D view, clicking a card opens its
  // detail dialog (client components hydrated).
  if ((await page.locator("html").getAttribute("data-view")) === "3d") {
    await expect(page.locator("canvas")).toHaveCount(1, { timeout: 10_000 });
  } else {
    await firstCard.click();
    await expect(page.getByRole("dialog")).toBeVisible();
  }

  expect(messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m))).toEqual([]);
});

test("text version loads with no CSP violations and hydrates", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => messages.push(e.message));

  const res = await page.goto("/text");
  expect(res!.headers()["content-security-policy"]).toContain("'nonce-");
  await page.waitForLoadState("networkidle");

  const firstCard = page.locator("#experience .tc").first();
  await expect(firstCard).toBeVisible();
  await firstCard.click();
  await expect(page.getByRole("dialog")).toBeVisible();

  expect(messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m))).toEqual([]);
});

test("404 page loads with no CSP violations", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => messages.push(e.message));

  const res = await page.goto("/this-page-does-not-exist");
  expect(res?.status()).toBe(404);
  expect(res!.headers()["content-security-policy"]).toContain("'nonce-");
  await page.waitForLoadState("networkidle");

  await expect(page.getByRole("link", { name: /home/i })).toBeVisible();
  expect(messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m))).toEqual([]);
});
