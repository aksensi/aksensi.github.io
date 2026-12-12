# M0 Repository assessment and implementation plan

Inspected 2026-12-11. Base: fc23f9b. V1 is preserved by tag v1.0.0 and remains on main/GitHub Pages. V2 is an isolated checkout and feature branch; no V1 route changes will be deployed.

## Current architecture
Vanilla multi-page HTML/CSS/JS. No framework, runtime dependencies or routing library. scripts/build.mjs allowlists static assets into dist; scripts/check.mjs checks links, content invariants and script syntax. GitHub Actions deploys main to Pages. CSS cascade: styles.css, editorial.css, refinement.css; IBM Plex Mono, forest green/lime, light/dark localStorage preference, 760px and 1200px layout breakpoints. app.js owns filters and native dialogs; outside.js owns the gallery. content.js holds 22 projects, 9 skill groups, 4 publications and 3 professional cases. Experience/education/about/interests currently live in HTML. SEO lives in page heads and social-card.svg. No backend or CSP currently.

## Files and reusable elements
Retain assets, all three shared stylesheets, content.js, portfolio interactions and outside gallery. Reuse header/footer markup, wordmark/cursor, theme tokens, buttons, focus styles, native links and breakpoints. New page-specific CSS must not override portfolio geometry. Reuse approved public facts only; do not ingest resumes, awards, grades or private files.

## Routes
V1 / and #section anchors remain untouched on main. V2 / is Chat; /portfolio.html contains the former index; /outside.html remains compatible; /chat, /portfolio, /outside-of-work and /privacy map to static HTML via Pages redirects. Old homepage fragments migrate to portfolio.html, with #skills mapped to #expertise. Deep project hashes remain supported. Logo points to V2 home. All pages share Chat | Portfolio | Outside of work.

## Strategy and dependencies
M1: static conversational page, progressive enhancement and curated fallback. M2: build-time public knowledge extraction, stable records/sources, checksum, 20 FAQs, lexical retrieval and deterministic scope gates. M3: same-origin Pages Function service binding to private Worker, Turnstile sessions, SQLite Durable Object atomic quotas/leases/idempotency. M4: isolated configurable Gemini REST adapter, server-only prompt and complete output validation. M5: Node test runner, mocked provider/fetch, Wrangler local build/runtime smoke checks, browser accessibility/regression review. M6: operator configures free accounts, model/quota verification, secrets and deployment; inference disabled until complete. M7/M8 require real traffic/custom domain and remain future work. New dev dependencies only: pinned Wrangler, TypeScript and Cloudflare types; standard Web APIs at runtime.

## Risks and boundaries
No production resources are provisioned without account access. Free Gemini availability and actual limits are project-specific. Google terms currently restrict unpaid API clients in EEA/CH/UK and prohibit likely-under-18 audiences: live requests use automatic bot verification and a verified-country allowlist (US initial operator-configurable default); static/FAQ browsing remains global. Unknown country fails closed. No universal abuse or factual correctness guarantee. Live AI starts OFF with zero budgets. Strongly consistent singleton quota coordinates all inference; failure never bypasses it. Changes to HTML route assumptions need regression checks. Long response output must be validated before rendering; no streaming or raw HTML.

## Initial acceptance criteria
Chat works without provider/accounts; all existing routes/interactions survive; keyboard/320-430px layouts usable; source links trusted. Every generated call has a verified session and atomic reservation; failures never retry or refund dispatched usage. No secret in public dist. Unknown model/quotas disables AI. Documentation must distinguish executed checks from deferred account/live-provider checks.
