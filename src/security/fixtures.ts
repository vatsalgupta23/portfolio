/**
 * Test-only fixture pages live under /e2e (src/app/e2e) and exist only on a
 * server started with E2E=1 (Playwright's webServer). The proxy checks this
 * per request and answers 404 before anything renders; the pages also call
 * notFound() as a second line of defence.
 */
export function isBlockedFixture(pathname: string, env: Record<string, string | undefined>): boolean {
  const fixture = pathname === "/e2e" || pathname.startsWith("/e2e/");
  return fixture && env.E2E !== "1";
}
