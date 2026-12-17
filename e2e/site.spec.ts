import { test, expect } from "@playwright/test";
import { experience, projects } from "../src/data/resume";

test("home page renders every card and the contact link", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);

  const html = await page.content();
  for (const e of experience) expect(html).toContain(e.role);
  for (const p of projects) expect(html).toContain(p.org);

  await expect(page.locator('a[href="mailto:guptavat@msu.edu"]').first()).toBeVisible();
});
