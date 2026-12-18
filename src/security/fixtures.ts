/**
 * Test-only fixture pages live under /e2e (src/app/e2e). They are only built
 * with E2E=1 (see pageExtensions below). As a second guard, the proxy 404s
 * them per request unless the server also runs with E2E=1, before anything
 * renders; the pages call notFound() as a third.
 */
export function isBlockedFixture(pathname: string, env: Record<string, string | undefined>): boolean {
  const fixture = pathname === "/e2e" || pathname.startsWith("/e2e/");
  return fixture && env.E2E !== "1";
}

/**
 * Page extensions for next.config.ts. The fixture pages are named
 * `page.e2e.tsx`, which only counts as a page when "e2e.tsx" is listed, so
 * they are compiled into builds made with E2E=1 and absent (a plain 404)
 * from every other build, including production.
 */
export function pageExtensions(env: Record<string, string | undefined>): string[] {
  const base = ["tsx", "ts", "jsx", "js"];
  return env.E2E === "1" ? ["e2e.tsx", ...base] : base;
}
