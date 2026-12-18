import { describe, expect, it } from "vitest";
import { buildCsp, securityHeaders } from "./headers";
import { config } from "../proxy";

describe("buildCsp", () => {
  it("builds a nonce-only production policy", () => {
    const csp = buildCsp("abc123", { dev: false });
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).toContain("img-src 'self' blob: data:");
    expect(csp).toContain("font-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    // No worker is ever started: no worker-src, so blob: workers fall back to script-src and are refused.
    expect(csp).not.toContain("worker-src");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toMatch(/\s{2,}|\n/);
  });

  it("never nonces style-src (a nonce would disable 'unsafe-inline')", () => {
    const styleSrc = buildCsp("abc123", { dev: false })
      .split(";")
      .find((d) => d.trim().startsWith("style-src"));
    expect(styleSrc).not.toContain("nonce-");
  });

  it("adds 'unsafe-eval' to script-src only in dev", () => {
    const csp = buildCsp("x", { dev: true });
    expect(csp).toContain("script-src 'self' 'nonce-x' 'strict-dynamic' 'unsafe-eval'");
  });
});

describe("securityHeaders", () => {
  it("returns the static security headers", () => {
    expect(securityHeaders()).toMatchObject({
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    });
  });
});

describe("proxy matcher", () => {
  const entry = config.matcher[0];
  const re = new RegExp(`^${entry.source}$`);

  it.each(["/_next/static/x.js", "/_next/image", "/favicon.ico", "/fonts/a.woff"])(
    "skips %s",
    (path) => expect(re.test(path)).toBe(false),
  );

  it.each(["/", "/text"])("runs on %s", (path) => expect(re.test(path)).toBe(true));

  it("skips prefetch requests", () => {
    expect(entry.missing).toEqual([
      { type: "header", key: "next-router-prefetch" },
      { type: "header", key: "purpose", value: "prefetch" },
    ]);
  });
});
