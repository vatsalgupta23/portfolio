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

  const firstCard = page.locator("#experience .tc").first();
  await expect(firstCard).toBeVisible();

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

  // Client components hydrated (scripts ran under the nonce): clicking a
  // card opens its detail dialog.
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
