import { NextResponse, type NextRequest } from "next/server";
import { isBlockedFixture } from "@/security/fixtures";
import { buildCsp, securityHeaders } from "@/security/headers";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development" });

  // Next reads the nonce from the request's CSP header and applies it to its
  // own scripts during rendering.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  // Test fixtures (/e2e/*) only exist when the server runs with E2E=1. A
  // rewrite to a path no route matches renders the site's 404 page with a
  // real 404 status (a notFound() inside the streamed page would send 200).
  const response = isBlockedFixture(request.nextUrl.pathname, process.env)
    ? NextResponse.rewrite(new URL("/_e2e-fixtures-disabled", request.url), { request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  for (const [key, value] of Object.entries(securityHeaders())) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: [
    /*
     * Every path except API routes, static build output, image optimisation,
     * the favicon and self-hosted fonts; prefetches are skipped too.
     */
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|fonts/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
