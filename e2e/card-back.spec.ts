import { test, expect, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import path from "node:path";

/**
 * Card textures (Task 5). The fixture route renders CardBack for a synthetic
 * card with 5 × 300-character bullets and rasterizes card faces and backs.
 * It only exists while the server runs with E2E=1 (playwright.config.ts sets
 * it); otherwise it is a 404 (last test).
 */
const FIXTURE = "/e2e/card-back";

type Result = { id: string; side: string; source: string; width: number; height: number; blank: boolean };

function collectCsp(page: Page) {
  const messages: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => messages.push(e.message));
  return () => messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m));
}

async function results(page: Page, timeout: number): Promise<Result[]> {
  const out = page.getByTestId("raster-results");
  await expect(out).toHaveAttribute("data-done", "true", { timeout });
  return JSON.parse((await out.getAttribute("data-results")) ?? "[]") as Result[];
}

test("a long card back fits its face: text shrinks to ≥ 12 px, then clamps (Review Focus 5)", async ({ page }) => {
  const csp = collectCsp(page);
  const res = await page.goto(FIXTURE);
  expect(res?.status()).toBe(200);
  await page.evaluate(() => document.fonts.ready);

  const back = page.getByTestId("card-back-long");
  await expect(back).toBeVisible();
  const box = await back.boundingBox();
  expect(Math.round(box!.width)).toBe(300);
  expect(Math.round(box!.height)).toBe(419);

  const m = await back.evaluate((el) => {
    const list = el.querySelector("ul")!;
    const items = [...el.querySelectorAll("li")];
    return {
      root: { scroll: el.scrollHeight, client: el.clientHeight },
      list: { scroll: list.scrollHeight, client: list.clientHeight },
      sizes: items.map((li) => parseFloat(getComputedStyle(li).fontSize)),
      clamp: list.style.getPropertyValue("--cb-lines"),
      count: items.length,
    };
  });
  expect(m.count).toBe(5);
  expect(m.root.scroll).toBeLessThanOrEqual(m.root.client);
  expect(m.list.scroll).toBeLessThanOrEqual(m.list.client);
  for (const s of m.sizes) {
    expect(s).toBeGreaterThanOrEqual(12);
    expect(s).toBeLessThanOrEqual(14);
  }
  // 1500 characters cannot fit at 12 px, so lines were clamped.
  expect(m.sizes[0]).toBe(12);
  expect(m.clamp).not.toBe("");

  // A real card's back keeps the full 14 px and no clamp.
  const real = await page.getByTestId("card-back-real").evaluate((el) => ({
    size: parseFloat(getComputedStyle(el.querySelector("li")!).fontSize),
    clamp: el.querySelector("ul")!.style.getPropertyValue("--cb-lines"),
    fits: el.scrollHeight <= el.clientHeight,
  }));
  expect(real.fits).toBe(true);
  expect(real.size).toBeGreaterThanOrEqual(12);

  expect(csp()).toEqual([]);
});

test("cards rasterize under the strict CSP with modern-screenshot", async ({ page }) => {
  const csp = collectCsp(page);
  await page.goto(FIXTURE);
  const list = await results(page, 20_000);
  expect(list.length).toBe(4);
  for (const r of list) {
    expect(r, JSON.stringify(r)).toMatchObject({ source: "dom", width: 900, height: 1257, blank: false });
  }
  expect(csp()).toEqual([]);
});

test("cards still rasterize when fonts never finish loading (Review Focus 4)", async ({ page }) => {
  const csp = collectCsp(page);
  // Font requests hang forever: document.fonts.ready never settles.
  await page.route(/\.(woff2?|ttf|otf)(\?|$)/, () => {});
  const started = Date.now();
  await page.goto(FIXTURE, { waitUntil: "domcontentloaded" });
  const list = await results(page, 30_000);
  expect(list.length).toBe(4);
  for (const r of list) {
    expect(r, JSON.stringify(r)).toMatchObject({ width: 900, height: 1257, blank: false });
    expect(["dom", "fallback"]).toContain(r.source);
  }
  console.log(`rasterized with hung fonts in ${Date.now() - started} ms: ${list.map((r) => r.source).join(",")}`);
  expect(csp()).toEqual([]);
});

test("the fixture route is a 404 when the server runs without E2E=1", async ({ request }) => {
  test.setTimeout(60_000);
  const port = 3107;
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port) };
  delete env.E2E;
  const next = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  // Same production build as the main test server, started without E2E.
  const server = spawn(process.execPath, [next, "start", "-p", String(port)], { env, stdio: "ignore" });
  try {
    const url = `http://localhost:${port}${FIXTURE}`;
    let status = 0;
    for (let i = 0; i < 100 && status === 0; i++) {
      status = await request
        .get(url, { failOnStatusCode: false, timeout: 2_000 })
        .then((r) => r.status())
        .catch(() => 0);
      if (status === 0) await new Promise((r) => setTimeout(r, 300));
    }
    expect(status).toBe(404);
    const body = await (await request.get(url, { failOnStatusCode: false })).text();
    expect(body).not.toContain("card-back-long");
  } finally {
    server.kill();
  }
});
