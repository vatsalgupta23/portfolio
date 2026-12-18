# 3D card binder portfolio: design

Date: 2026-12-17 · Repo: `vatsalgupta23/portfolio` · Branch: `feature/3d-binder`

## Intent

Vatsal's portfolio (Next.js 16, React 19, Tailwind 4, deployed on Vercel from `main`) currently shows his
experience and projects as holographic trading cards on a plain paper-themed page. He finds it too simple
and wants an interactive 3D site that people remember. He chose:

- **Direction:** a collector's card binder (over a foldable-phone concept).
- **Technology:** full WebGL with React Three Fiber (over CSS 3D and a hybrid).
- **Scope:** the binder *is* the whole site (over "binder as first screen above the plain page" and
  "binder as a widget"). Intro, experience, projects, skills, education and contact all live inside it.

Why: stand out to recruiters and other developers, and show front-end skill through the site itself.

## Goals

1. Landing on the site shows a 3D binder on a desk with Vatsal's name on the cover. Clicking it opens it.
2. Visitors turn pages (drag, click, keys, swipe, or side tabs) and see every section inside the binder.
3. Each experience and project is a card in a sleeve. Clicking a card lifts it toward the camera; it tilts
   with the pointer and catches the foil; clicking again flips it to show the full description on the back.
4. Content still comes from `src/data/resume.ts`, so adding a project (the `portfolio-project` skill) adds
   a card to the binder with no 3D work.
5. Runs smoothly on a typical laptop: ≥ 50 fps during page turns on integrated graphics at 1080p.

## Non-goals

- No backend, CMS, accounts, analytics changes, sound, or multiplayer.
- No user-authored 3D models from external tools; everything is built in code (simple geometry).
- No new content; copy stays as on the current site.

## Anti-goals (fail even if it "works")

- A recruiter can't find the experience, a project, or the email within ~10 seconds.
- Card text is blurry or hard to read at the inspect zoom.
- The page shows a long blank or spinner before anything useful appears.
- Content is invisible to screen readers or search engines.
- It looks like a copy of an existing product (Pokémon binders, the "Foldfolio" phone portfolio).
  The binder, cover and card frames stay original, as the cards are today.

## Constraints

- Next.js 16.4 App Router (read `node_modules/next/dist/docs/` before Next-specific code), React 19.3,
  TypeScript, Tailwind 4. Libraries: `three` 0.187, `@react-three/fiber` 9.8, `@react-three/drei` 10.7.
- Global rules for this repo: work on a feature branch, open a PR, merge (squash) only after CI is green.
  CI does not exist yet and is a **separate, earlier PR** (`feature/ci`): `npm ci`, lint, type-check,
  tests, build, `npm audit` (fail on high/critical), secret scanning, CodeQL, dependency review,
  Dependabot, actions pinned to SHAs, least-privilege permissions, `SECURITY.md`, security headers.
  **That PR is part of this plan and is merged before binder work starts**; it also sets up Vitest and
  Playwright so the binder PR only adds tests.
- **CSP (my call):** the global rules require a nonce-based CSP. Nonces need per-request rendering, so `/`
  and `/text` are rendered dynamically (a `proxy.ts` sets the nonce; Next applies it to its scripts) instead
  of being prerendered as static pages. The cost is a small server render per request on Vercel, which is
  acceptable for a portfolio. The policy allows what the binder needs and nothing broader:
  no `worker-src` (page text ended up canvas-drawn, not troika, so no worker is ever started),
  `img-src 'self' data: blob:` (rasterized card textures), `font-src 'self'`, no `unsafe-eval`, no
  `unsafe-inline` for scripts. If `modern-screenshot` cannot work under this policy, use the canvas
  fallback (section 5) for all cards rather than loosening the CSP.
- Pushes from this PC need `git -c http.sslBackend=schannel push`.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| A. CSS 3D transforms around the existing DOM cards | Light, crisp, accessible; no real lighting or bending paper | Not chosen |
| **B. Full WebGL (React Three Fiber)** | Real lighting, shadows, bending pages, camera; cards must become textures + shaders; ~250 KB gzip of 3D code; more work for mobile and accessibility | **Chosen by Vatsal** |
| C. WebGL binder with DOM cards layered in 3D (drei `<Html transform>`) | Layers drift out of sync, foil blending breaks | Rejected |

Within B, for scope: **binder is the whole site** (chosen) vs. binder as first screen above the plain page
vs. binder as a widget.

## Experience, step by step

### 1. Arrival
- **Progressive enhancement (my call):** the server always renders the full readable 2D site (today's
  `page.tsx` sections). Without JavaScript, for crawlers, or if anything 3D fails, that is what people see.
- A tiny inline script in `<head>` (nonce'd) runs before first paint: if WebGL2 is available, the device
  passes the capability check and reduced motion isn't forcing the text version, it adds `data-view="3d"`
  to `<html>`. CSS then hides the 2D sections visually (still in the DOM for screen readers) and shows a
  static **poster** (CSS/SVG illustration of the closed binder on the desk with the name), so there is no
  flash of the 2D site before the binder.
- If the 3D chunk fails to load or WebGL context creation fails, the client removes `data-view="3d"` and
  the 2D site shows.
- The 3D scene is loaded with `next/dynamic` (`ssr: false`). When ready, it fades in over the poster with
  the camera in the same framing, so the swap is seamless.
- A small, always-visible text bar (top-left): name, "Email", "GitHub", "LinkedIn", "Text version".

### 2. The closed binder
- Scene: a wooden or cloth desk surface, soft key light + fill, contact shadows. A 3-ring binder with a
  padded cover: Vatsal's name embossed, "Computer Science · Michigan State", a small original emblem.
- Idle: subtle camera breathing and pointer parallax (off under reduced motion).
- Click / Enter / Space / "Open" hint → cover swings open (~0.9 s), camera eases to the open-binder view.

### 3. Inside: pages and tabs
Content is laid out as **spreads** (left + right page). Order:

1. **Inside cover + page 1 · About:** an "ID card" style page with name, the two-paragraph intro from the
   current site, and the three links as tappable labels; right page: skills as a printed checklist sheet.
2. **Experience spreads:** card sleeves, **2 × 2 per page** (4 per page, 8 per spread), in data order.
3. **Project spreads:** same sleeve pages; projects start on a new page; first project page gets a header.
4. **Last spread · Education & contact:** education, activities, and a contact page (email, GitHub, LinkedIn).

Pagination is a pure function of `resume.ts` (number of cards → number of pages), so new projects add
sleeves and, when needed, pages.

- **Tabs** on the binder edge (About, Experience, Projects, Contact) jump to their section; turning
  multiple pages animates quickly through them (or jumps instantly under reduced motion).
- **Turning:** drag a page corner/edge (page follows the pointer and completes past halfway), click the
  outer half of a page, ← / → keys, on-screen arrow buttons, swipe on touch.
- Pages are segmented planes bent along their spine (skinned mesh with a bone chain, or vertex shader
  curl) with a slight curl during the turn and a soft shadow on the page underneath.

### 4. Inspecting a card
- Hover: card slides slightly out of its sleeve, foil intensifies, cursor becomes a pointer.
- Click: card lifts out of the sleeve and flies toward the camera (center, ~70% viewport height); the
  binder dims. The card tilts with the pointer (same feel as today's HoloCard) and the foil shader reacts.
- Click again or "Flip" → card rotates 180° to its **back**, which shows role, company, dates, location,
  the full bullets, and stack: the same content as today's detail dialog.
- Esc, clicking the backdrop, or "Back to binder" returns the card to its sleeve.
- Prev/next arrows while inspecting move to the neighboring card without returning first.

### 5. Card rendering (my call)
- Card **faces and backs are rasterized from React DOM** at runtime: the existing `HoloCard` markup
  (minus its CSS foil layers) and a new `CardBack` component are rendered offscreen and captured with
  `modern-screenshot` at 3× (≈ 900 × 1257 px) after `document.fonts.ready`, then uploaded as textures.
  This keeps one source of truth for card design and keeps text crisp.
- Textures are created lazily per spread (current, next, previous) and cached; disposed when far away.
- **Foil** is a custom shader on the card face: view-angle and pointer driven rainbow bands, a diagonal
  sheen, and sparkles for Ultra Rare, with the same rarity rules as now (Rare: foil on the art window via
  a mask; Holo Rare: whole card; Ultra Rare: whole card + sparkles + gold frame already in the texture).
- Fallback if rasterization fails: a simpler canvas-drawn card (name, HP, type color, org) so the binder
  never shows blank sleeves.

### 6. Non-card pages
- Text on About/Skills/Education/Contact pages uses drei `<Text>` (SDF, crisp at any zoom) with the site's
  fonts (local `.woff` files served from `/public/fonts`, same families as today: Fraunces, IBM Plex Sans/Mono).
- Links on pages are meshes that open the URL in a new tab and are mirrored by real `<a>` elements in the
  accessible layer.

## Devices and fallbacks

- **Desktop / laptop:** full spread view.
- **Phones (portrait):** binder shown one page at a time (camera closer, spread split), swipe to turn,
  tabs as a bottom bar. Card inspect fills the width.
- **Low capability** (no WebGL2, context creation fails, or `navigator.hardwareConcurrency <= 2`): the
  current 2D site (`page.tsx` sections) renders instead. Same if the 3D bundle fails to load.
- **Reduced motion:** no idle motion or parallax; page turns and card moves become short fades.
- **"Text version" link:** always available; shows the current 2D site (route `/text`, prerendered).
- Frame budget: DPR clamped to [1, 2]; drop to DPR 1 and disable shadows if average frame time > 22 ms.

## Accessibility and SEO

- The full content is server-rendered as semantic HTML (headings, lists, links): visible by default,
  visually hidden only when `data-view="3d"` is set, and always visible in `/text`. Search engines and
  screen readers read this layer.
- Keyboard: Tab reaches the text bar, binder tabs, page arrows and every card on the current spread (via
  hidden focusable buttons positioned over the canvas); Enter inspects/flips; Esc returns. Visible focus
  rings are drawn in 3D on the focused card.
- Live region announces "Experience, page 2 of 3" on page change.

## Performance

- Initial HTML + poster + text bar paint before any 3D JS. 3D code is one lazy chunk.
- Target: LCP from the poster < 2.5 s on a mid laptop; 3D interactive < 4 s on broadband.
- Geometry is procedural (no GLB downloads). Desk/cover textures are small (≤ 1024 px, compressed WebP or
  generated in shaders).

## Testing

- Unit (Vitest): pagination (cards → pages/spreads, tab targets), rarity → foil config, capability
  detection, and data validation of `resume.ts` (required fields, exactly two moves, card name ≤ 17
  characters, the longest current name "Satellite Analyst", which fits on the card today; the earlier
  "14" in the `portfolio-project` skill gets corrected to 17).
- E2E smoke (Playwright, Chromium, run in CI): `/` loads, the accessible layer contains every role and
  project, `/text` renders, and with WebGL available the canvas appears and the "Open" control works.
- Manual: Chrome, Firefox, Safari (if available), Android Chrome; check fps with the Performance panel.

## Delivery

1. PR `feature/ci`: CI/CD, Dependabot, SECURITY.md, security headers. Merge first.
2. PR `feature/3d-binder` (this design): binder, `/text` route, tests. May land in a few commits but one PR.
3. Update the `portfolio-project` skill: mention that cards appear in the binder automatically and that
   the 14-character name limit and two moves are enforced by tests.

## Left to the builder

Exact visual styling of the desk, cover and emblem (original, warm, consistent with the paper theme);
animation timings; whether page bending uses bones or a vertex shader; the shader details of the foil;
the exact low-capability heuristic beyond the rules above; file/component structure.
