# V2 test report

Date: December 11, 2026. Environment: Windows, Node 24.18.0; exact npm development dependency versions in package-lock.json. No production credentials or live Gemini calls used. Base V1 fc23f9b remains on main.

## Executed commands and results

| Check | Actual result |
|---|---|
| npm run check | Passed: static pages, navigation, source IDs/anchors, public-only knowledge, 22 projects, 9 skill groups, 4 publications and 3 professional cases |
| npm test | 109 Node tests passed, 0 failures; includes automatic static build and public-artifact scan |
| npm run typecheck | Passed TypeScript checking for Worker, Pages proxy and shared core |
| npm run lint | JavaScript syntax validation passed; not a claim of a complete semantic ESLint audit |
| npm run format:check | Passed for the newly authored/modified application modules listed in package.json |
| npm run build | Passed; 41 frontend files; backend, prompts, tests, docs, environment files and node_modules excluded |
| npm run pages:build | Pages Function compiled successfully |
| npm run worker:build | Wrangler dry run passed; no production resource created; ~81 KiB uncompressed Worker bundle |
| npm run test:runtime | 1 Miniflare/Cloudflare runtime integration passed with actual SQLite-backed Durable Object |
| npm audit --audit-level=high | 0 vulnerabilities reported for the locked dependency tree at time of execution |

Node tests cover 20 curated FAQs, deterministic evaluation dataset, scope and injection/privacy refusals, aliases/retrieval, citation/output validation, XSS/URL/impersonation rejection, signed sessions/tampering/expiry, exact body schemas, role-history rejection, origin and region restrictions, Turnstile replay/hostname validation, provider outage/timeout, coordinator failure, no retry, idempotency, Pacific DST boundaries, quotas and reset behavior. Six critical chat token contrast pairs meet 4.5:1. Runtime test issued 12 concurrent SQLite RPC reservations against a budget of 2; exactly 2 were authorized. It also checked request/challenge replay and topic storage.

## Manual browser review

Chrome desktop and device-emulated 375px/320px layouts reviewed. Three-way nav, initial composer, suggested questions, curated answer sources, follow-up controls, copy control presence and preserved Portfolio page were inspected. Production AI suggestion produced the approved quick answer without credentials. Widths fit without visible horizontal clipping. New conversation and source/portfolio navigation were exercised. Native device keyboard opening and physical touch devices were not tested. No Playwright/axe, full screen-reader, 390px/430px matrix or Lighthouse/Core Web Vitals certification is claimed.

## Resolved findings

Initial Miniflare test used a legacy option shape; corrected using the installed official convertV4MiniflareOptions adapter and reran successfully. HTML formatting initially broke a whitespace-sensitive nav assertion; corrected the assertion. Browser review found first-person biography copy in curated answers; corrected to third-person and added regression coverage. Technology follow-up initially repeated too much context; shortened to tagged technologies. Formatting check caught a renamed long test title; reformatted before final verification. Public artifact tests now run after a fresh build, including in clean CI. Linux CI exposed a config-relative Worker output-directory mismatch masked by a previous local artifact; the build now supplies an absolute repository-root output path and the runtime test is rerun against that fresh bundle.

## Deferred release checks and residual risk

No Cloudflare account provisioning/deployment, real Turnstile flow, actual model selection/free quotas, Gemini-generated factuality or production smoke test has been verified. API tests use mocks for upstreams; they do not prove current account eligibility. Live inference remains disabled with zero budgets. Full audience/region/provider-term review is operator-owned. A heuristic output/source check cannot prove semantic grounding; human review of live answers remains required. Scope false positives/negatives, shared-IP limits and free-platform exhaustion remain possible. M6 is pending operator configuration; M7/M8 are future work. This is deployment-prepared code, not a claim of a running production AI service.

Quota contact update: five additional deterministic tests cover contact fallback for application/provider/rate limits, unrelated errors and cooldown durations. No live Gemini quota was used.
