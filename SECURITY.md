# Security Policy

## Supported versions

Only the `main` branch is supported. It is what the live site is deployed from;
fixes land there and redeploy automatically.

## Reporting a vulnerability

Please report security issues privately. Do not open a public issue.

- Use GitHub's **private vulnerability reporting**: the repository's
  **Security** tab, then **Report a vulnerability**.
- Or email **guptavat@msu.edu** with "Security" in the subject.

Include what you found, how to reproduce it, and the impact you expect. You
should get a reply within a week. Please give a reasonable time to fix the
issue before disclosing it publicly.

## What the site collects

This is a static-content personal portfolio. It has:

- no user accounts or logins,
- no forms or other user input,
- no cookies, analytics or tracking scripts.

The only contact mechanism is a `mailto:` link, which opens your own mail client.

## Protections in place

- A per-request nonce Content-Security-Policy (`src/proxy.ts`,
  `src/security/headers.ts`): scripts run only with the nonce, no `unsafe-eval`
  in production, no framing (`frame-ancestors 'none'`), no plugins.
- HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy` and a restrictive
  `Permissions-Policy` on every page.
- CI on every pull request: lint, type-check, tests, production build,
  `npm audit`, secret scanning, CodeQL and dependency review; Dependabot keeps
  dependencies current.
