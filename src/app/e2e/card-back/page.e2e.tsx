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
 * Test-only page for e2e/card-back.spec.ts. The .e2e.tsx extension keeps it
 * out of every build not made with E2E=1 (next.config.ts pageExtensions), so
 * production has no such route. In an E2E build served without E2E=1 the
 * proxy 404s it, and this check is the last guard.
 */
export default async function CardBackFixturePage() {
  await connection();
  if (process.env.E2E !== "1") notFound();
  return <CardBackFixture />;
}
