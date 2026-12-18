/**
 * Content-Security-Policy for a page rendered with a per-request nonce.
 *
 * - script-src is nonce-only ('strict-dynamic' lets Next's nonced bootstrap
 *   load its chunks). 'unsafe-eval' is added only in dev, where React uses
 *   eval for debugging; production never needs it.
 * - style-src allows 'unsafe-inline' and deliberately has no nonce: the cards
 *   use React `style={{...}}` attributes, which nonces cannot cover, and a
 *   nonce in the list would make browsers ignore 'unsafe-inline'.
 * - No worker-src: nothing starts a worker (page text is drawn on a canvas,
 *   not with drei's <Text>/troika, and modern-screenshot's workerUrl stays at
 *   its default, null), so workers fall back to script-src and blob: workers
 *   are refused. Nothing is loosened for the 3D view.
 */
export function buildCsp(nonce: string, opts: { dev: boolean }): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ];
  return directives.join("; ");
}

/** Static security headers sent with every proxied response. */
export function securityHeaders(): Record<string, string> {
  return {
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), browsing-topics=()",
    "X-Frame-Options": "DENY",
  };
}
