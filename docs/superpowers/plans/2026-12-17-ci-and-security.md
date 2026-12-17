# CI and Security Baseline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add production-level CI/CD, test tooling, Dependabot, security headers with a nonce CSP, and `SECURITY.md` to the portfolio, as PR `feature/ci`, merged before any binder work.

**Architecture:** GitHub Actions workflows run on every PR and push to `main`. Vitest covers data/logic; Playwright covers the rendered site and headers. A `src/proxy.ts` sets a per-request nonce CSP plus the other security headers, which makes `/` dynamically rendered.

**Tech Stack:** GitHub Actions, Vitest 5, Playwright 1.66 (Chromium), CodeQL, gitleaks, Dependabot, Next.js 16.4 Proxy.

**Spec:** `docs/superpowers/specs/2026-12-17-3d-binder-design.md` (Constraints and Delivery sections)

## Global Constraints

- Branch `feature/ci` from up-to-date `main`; one PR; squash-merge only after every check is green; delete the branch after merge.
- Push with `git -c http.sslBackend=schannel push`.
- Every third-party action pinned to a full commit SHA with the version in a trailing comment (`uses: actions/checkout@<sha> # v5.x.y`). Resolve SHAs at implementation time with `gh api repos/<owner>/<repo>/git/ref/tags/<tag> --jq .object.sha` (dereference annotated tags).
- Every workflow declares top-level `permissions: contents: read`; jobs add only what they need (CodeQL: `security-events: write`).
- Node 22 in CI (`actions/setup-node` with `node-version: 22`, `cache: npm`).
- `npm audit --audit-level=high` must pass; fix or override advisories, never ignore silently.
- Before writing Next-specific code, read `node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md` and `.../03-api-reference/03-file-conventions/proxy.md`.

## Review Focus

1. **Inline `style` attributes under CSP** — React's `style={{…}}` renders `style="…"` attributes, which a nonce-only `style-src` blocks; the cards would lose their type colors. Expect `style-src 'self' 'unsafe-inline'` (no nonce in `style-src`, since a nonce disables `'unsafe-inline'`). Test in Task 3.
2. **CSP console violations on first load** — any blocked script/style/font shows as a console error; the e2e test fails on any `Content-Security-Policy` console message. Test in Task 3.
3. **Dev server still works** — `npm run dev` needs `'unsafe-eval'` in `script-src` only when `NODE_ENV=development`. Covered by a unit test of the header builder in Task 3.
4. **Prefetch/static requests** — the proxy must not run on `_next/static`, `_next/image`, `favicon.ico`, `fonts/` or prefetches. Unit-test the matcher config in Task 3.
5. **A new project with bad data** — the `portfolio-project` routine adds cards to `resume.ts`; a card with three moves or a 20-character name must fail CI, not silently break the card. Test in Task 1.

---

### Task 1: Test tooling and data validation

**Files:**
- Modify: `package.json` (scripts `test`, `test:e2e`, `typecheck`; devDeps `vitest`, `@playwright/test`)
- Create: `vitest.config.ts`, `playwright.config.ts`
- Create: `src/data/validate.ts`
- Test: `src/data/resume.test.ts`, `e2e/site.spec.ts`

**Interfaces:**
- Produces: `validateCards(cards: CardData[]): string[]` (list of human-readable problems, empty when valid) in `src/data/validate.ts`. Scripts: `npm test` (vitest run), `npm run test:e2e` (playwright test), `npm run typecheck` (tsc --noEmit).

- [ ] **Step 0: Branch.** `git switch main && git -c http.sslBackend=schannel pull --ff-only && git switch -c feature/ci`, then `git cherry-pick` the design-doc and plan commits from `feature/3d-binder` so the spec and both plans land on `main` with this PR. Rebase `feature/3d-binder` on `main` after merge.
- [ ] **Step 1: Install** `npm i -D vitest@5 @playwright/test@1.66` and `npx playwright install chromium`. Vitest config: `environment: 'node'`, include `src/**/*.test.ts`, alias `@` → `./src`. Playwright config: `testDir: 'e2e'`, Chromium only, `webServer: { command: 'npm run build && npm run start', port: 3000, reuseExistingServer: !process.env.CI }`.

- [ ] **Step 2: Write failing tests** in `src/data/resume.test.ts`:

```ts
import { experience, projects } from "@/data/resume";
import { validateCards } from "@/data/validate";

test("current resume data is valid", () => {
  expect(validateCards([...experience, ...projects])).toEqual([]);
});
test("rejects a card with three moves", () => {
  const bad = { ...projects[0], moves: [...projects[0].moves, projects[0].moves[0]] };
  expect(validateCards([bad])).toContain(`${bad.id}: needs exactly 2 moves`);
});
test("rejects names over 17 characters", () => {
  const bad = { ...projects[0], name: "A Very Long Card Name" };
  expect(validateCards([bad])).toContain(`${bad.id}: name longer than 17 characters`);
});
test("rejects duplicate ids", () => {
  expect(validateCards([projects[0], projects[0]])).toContain(`${projects[0].id}: duplicate id`);
});
test("rejects move text over 90 characters", () => {
  const m = { ...projects[0].moves[0], text: "x".repeat(91) };
  const bad = { ...projects[0], moves: [m, projects[0].moves[1]] };
  expect(validateCards([bad])).toContain(`${bad.id}: move "${m.name}" text longer than 90 characters`);
});
```

And `e2e/site.spec.ts`: `/` returns 200; page contains every `experience[i].role` and `projects[i].org` text; contains a `mailto:guptavat@msu.edu` link.

- [ ] **Step 3: Run** `npm test` → FAIL (`validate` module missing).
- [ ] **Step 4: Implement** `validateCards` with exactly the messages above, plus `bullets` 1–5 entries each ≤ 300 characters (`${id}: bullet longer than 300 characters`).
- [ ] **Step 5: Run** `npm test` → PASS; `npm run test:e2e` → PASS.
- [ ] **Step 6: Commit** `Add Vitest, Playwright and resume data validation`.

### Task 2: CI workflows and Dependabot

**Files:**
- Create: `.github/workflows/ci.yml`, `.github/workflows/codeql.yml`, `.github/workflows/dependency-review.yml`, `.github/dependabot.yml`

**Interfaces:**
- Consumes: npm scripts from Task 1 (`lint`, `typecheck`, `test`, `build`, `test:e2e`).
- Produces: required check names `verify`, `e2e`, `secrets`, `CodeQL`, `dependency-review` (later PRs rely on these names).

- [ ] **Step 1: `ci.yml`** — triggers `pull_request` and `push: branches: [main]`; `concurrency` cancels superseded runs per ref. Jobs:
  - `verify`: checkout → setup-node 22 → `npm ci` → `npm run lint` → `npm run typecheck` → `npm test` → `npm run build` → `npm audit --audit-level=high`.
  - `e2e` (needs `verify`): `npm ci` → `npx playwright install --with-deps chromium` → `npm run test:e2e`; upload `playwright-report/` as artifact on failure.
  - `secrets`: `gitleaks/gitleaks-action` with `fetch-depth: 0` checkout, `GITHUB_TOKEN` env.
- [ ] **Step 2: `codeql.yml`** — `github/codeql-action` init/analyze, language `javascript-typescript`, on PR, push to main, weekly schedule; job permissions `security-events: write`, `contents: read`.
- [ ] **Step 3: `dependency-review.yml`** — PR only; `actions/dependency-review-action` with `fail-on-severity: high`.
- [ ] **Step 4: `dependabot.yml`** — ecosystems `npm` (/) and `github-actions` (/), weekly, group minor+patch npm updates into one PR.
- [ ] **Step 5: Verify locally** that each `uses:` has a 40-char SHA: `grep -rhoE "uses: [^ ]+@[^ ]+" .github/workflows | grep -vE "@[0-9a-f]{40}$"` → no output.
- [ ] **Step 6: Commit** `Add CI, CodeQL, dependency review and Dependabot`.

### Task 3: Security headers, nonce CSP and SECURITY.md

**Files:**
- Create: `src/proxy.ts`, `src/security/headers.ts`, `SECURITY.md`
- Modify: `src/app/page.tsx` (await `connection()` so it renders per request)
- Test: `src/security/headers.test.ts`, `e2e/security.spec.ts`

**Interfaces:**
- Produces: `buildCsp(nonce: string, opts: { dev: boolean }): string` and `securityHeaders(): Record<string, string>` in `src/security/headers.ts`; `src/proxy.ts` exports `proxy` and `config` (matcher). The binder plan extends `buildCsp` with `worker-src 'self' blob:`.

- [ ] **Step 1: Write failing unit tests** (`headers.test.ts`):

```ts
const csp = buildCsp("abc123", { dev: false });
expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
expect(csp).toContain("style-src 'self' 'unsafe-inline'");
expect(csp).toContain("img-src 'self' blob: data:");
expect(csp).toContain("font-src 'self'");
expect(csp).toContain("object-src 'none'");
expect(csp).toContain("frame-ancestors 'none'");
expect(csp).not.toContain("unsafe-eval");
expect(buildCsp("x", { dev: true })).toContain("'unsafe-eval'");
expect(securityHeaders()).toMatchObject({
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), browsing-topics=()",
});
```

Plus a matcher test: the `config.matcher[0].source` regex (as `new RegExp`) does not match `/_next/static/x.js`, `/_next/image`, `/favicon.ico`, `/fonts/a.woff`, and matches `/` and `/text`.

- [ ] **Step 2: Run** `npm test` → FAIL.
- [ ] **Step 3: Implement** `buildCsp` (directives: `default-src 'self'`, script/style/img/font as tested, `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`), `securityHeaders`, and `proxy` following the Next CSP guide (nonce from `crypto.randomUUID()` base64; set `x-nonce` and CSP on the request; CSP + `securityHeaders()` on the response). Matcher source `/((?!api|_next/static|_next/image|favicon.ico|fonts/).*)` with the prefetch `missing` entries from the guide. In `page.tsx`, make `Home` async and `await connection()`.
- [ ] **Step 4: Write e2e** `e2e/security.spec.ts`: response to `/` has a `content-security-policy` header containing `'nonce-`, and the other four headers above; collect console messages during load and assert none contains `Content-Security-Policy`; the first experience card's type banner has a non-transparent computed background (inline styles applied).
- [ ] **Step 5: Run** `npm test && npm run test:e2e` → PASS. Run `npm run dev` and load `/` in the preview → page works, no CSP errors in the console.
- [ ] **Step 6: `SECURITY.md`** — how to report a vulnerability (email `guptavat@msu.edu`, GitHub private vulnerability reporting), supported version (`main`), what the site does and doesn't collect (no accounts, no forms, no cookies).
- [ ] **Step 7: Commit** `Add nonce CSP, security headers and SECURITY.md`.

### Task 4: Open the PR and merge when green

- [ ] **Step 1:** Push `feature/ci`, open a PR to `main` titled `Add CI, tests and security headers`, body listing the checks and noting `/` is now dynamically rendered for the CSP nonce.
- [ ] **Step 2:** Wait for all checks; fix failures on the branch.
- [ ] **Step 3:** Squash-merge, delete the branch, confirm the Vercel production deploy succeeds (`gh api repos/vatsalgupta23/portfolio/commits/main/statuses`) and the live `/` sends the CSP header.
- [ ] **Step 4:** Tell Vatsal about two settings only he can change: GitHub branch protection on `main` requiring the checks from Task 2, and in Vercel enabling deployment checks so production waits for those GitHub checks.
