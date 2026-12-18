import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CardBackFixture } from "./CardBackFixture";

export const metadata: Metadata = {
  title: "Card back fixture",
  robots: { index: false, follow: false },
};

// Rendered per request (see src/app/page.tsx), so the E2E check below runs on
// every request, never at build time.
export const instant = false;

/**
 * Test-only page for e2e/card-back.spec.ts. It exists only while the server
 * runs with E2E=1 (Playwright's webServer sets it); every other server,
 * including production, answers 404.
 */
export default async function CardBackFixturePage() {
  await connection();
  if (process.env.E2E !== "1") notFound();
  return <CardBackFixture />;
}
