import { test, expect, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import path from "node:path";
import { experience, projects } from "../src/data/resume";

/**
 * Card textures (Task 5). The fixture route renders CardBack for a synthetic
 * card with 5 × 300-character bullets and rasterizes card faces and backs.
 * The route is only compiled into builds made with E2E=1 (a .e2e.tsx page,
 * see pageExtensions in next.config.ts; playwright.config.ts builds and
 * starts the server with it) and the proxy 404s it at runtime unless the
 * server also runs with E2E=1 (last test).
 */
const FIXTURE = "/e2e/card-back";

type Marker = { clamped: boolean; marker: boolean; ellipsis: boolean; fits: boolean; size: number };

/** Clamp state of a rendered CardBack, as a reader of the texture would see it. */
async function markerState(page: Page, testId: string): Promise<Marker> {
  return page.getByTestId(testId).evaluate((el) => {
    const more = el.querySelector(".cb-more");
    const list = el.querySelector("ul")!;
    return {
      clamped: (el as HTMLElement).dataset.clamped === "true",
      marker: !!more && getComputedStyle(more).display !== "none" && /full details/i.test(more.textContent ?? ""),
      // A bullet fitCardBack shortened: its text differs from data-full and
      // ends in "…" (a bullet whose own copy ends in "…" does not count).
      ellipsis: [...el.querySelectorAll<HTMLElement>("li")].some((li) => {
        const text = li.textContent ?? "";
        return text !== li.dataset.full && text.trimEnd().endsWith("…");
      }),
      fits: list.scrollHeight <= list.clientHeight && el.scrollHeight <= el.clientHeight,
      size: parseFloat(getComputedStyle(el.querySelector("li")!).fontSize),
    };
  });
}

type Result = {
  id: string;
  side: string;
  source: string;
  width: number;
  height: number;
  blank: boolean;
  clamped?: boolean;
};

function collectCsp(page: Page) {
  const messages: string[] = [];
  const errors: string[] = [];
  page.on("console", (m) => messages.push(m.text()));
  page.on("pageerror", (e) => {
    messages.push(e.message);
    errors.push(e.message);
  });
  const csp = () => messages.filter((m) => /Content[- ]Security[- ]Policy/i.test(m));
  /** No CSP report and no page error. */
  csp.check = () => {
    expect(csp()).toEqual([]);
    expect(errors).toEqual([]);
  };
  return csp;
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

  expect(csp()).toEqual([]);
});

test("clamped backs show a visible marker; backs that fit do not", async ({ page }) => {
  await page.goto(FIXTURE);
  await page.evaluate(() => document.fonts.ready);

  // Synthetic extremes.
  expect(await markerState(page, "card-back-long")).toMatchObject({
    clamped: true,
    marker: true,
    ellipsis: true,
    fits: true,
  });
  expect(await markerState(page, "card-back-short")).toMatchObject({
    clamped: false,
    marker: false,
    ellipsis: false,
    fits: true,
    size: 14,
  });

  // Every real card: whichever ones clamp (depends on copy and font metrics,
  // so not pinned here) must show the marker, and the others must not.
  const clamped: string[] = [];
  for (const card of [...experience, ...projects]) {
    const m = await markerState(page, `card-back-${card.id}`);
    expect(m.fits, card.id).toBe(true);
    expect(m.size, card.id).toBeGreaterThanOrEqual(12);
    expect(m.marker, card.id).toBe(m.clamped);
    expect(m.ellipsis, card.id).toBe(m.clamped);
    if (m.clamped) clamped.push(card.id);
  }
  console.log(`real card backs clamped: ${clamped.join(", ") || "none"}`);

  // The canvas fallback marks clamping the same way.
  const fallback = JSON.parse((await page.getByTestId("raster-results").getAttribute("data-fallback")) ?? "{}");
  expect(fallback).toEqual({ "e2e-long": true, "e2e-short": false });
});

// @serial: capture time scales with CPU contention (see playwright.config.ts).
test("cards rasterize under the strict CSP with modern-screenshot", { tag: "@serial" }, async ({ page }) => {
  const csp = collectCsp(page);
  await page.goto(FIXTURE);
  const list = await results(page, 60_000);
  expect(list.length).toBe(4);
  for (const r of list) {
    expect(r, JSON.stringify(r)).toMatchObject({ source: "dom", width: 900, height: 1257, blank: false });
  }
  // The marker is real text in the captured back, not a line-clamp ellipsis.
  expect(list.find((r) => r.id === "e2e-long" && r.side === "back")?.clamped).toBe(true);
  csp.check();
});

test("cards still rasterize when fonts never finish loading (Review Focus 4)", { tag: "@serial" }, async ({ page }) => {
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
  csp.check();
});

test("the fixture route is a 404 when the server runs without E2E=1", async ({ request }) => {
  test.setTimeout(60_000);
  const port = 3107;
  const env: NodeJS.ProcessEnv = { ...process.env, PORT: String(port) };
  delete env.E2E;
  const next = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  // The E2E build (the route exists) served without E2E=1: the proxy 404s it.
  // Builds without E2E=1 have no such route at all (fixtures.test.ts checks
  // pageExtensions; verified with a plain `npm run build`).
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
