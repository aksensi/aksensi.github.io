# Deployment and operator setup

V1 stays at https://aksensi.github.io/ on main. V2 uses feature/conversational-portfolio, Cloudflare Pages, a private Worker, a same-origin service binding and a SQLite Durable Object. No Cloudflare resources, billing changes or Gemini requests have been provisioned by this implementation. The proposed aksensi.pages.dev hostname is not reserved or verified.

## Operator-owned steps
1. Sign in to your Cloudflare account and confirm Workers Free. Do not upgrade or add paid services. Ensure the account can create Pages/Workers/SQLite Durable Objects. Account/region restrictions require your own verification.
2. In Google AI Studio, create a dedicated portfolio project and API key. Keep it on an unpaid tier with billing disabled. Select an available stable text model supporting the implemented generateContent JSON-schema API. Check the current pricing page and your actual project limits: model ID, requests/day, requests/minute, input tokens/minute, and any additional limits. There is deliberately no assumed model or fixed free quota.
3. Review current Gemini terms, including audience and region restrictions. The initial live API permits verified US traffic only and requires adult confirmation. Unpaid clients are blocked for EEA/UK/Switzerland even if accidentally configured. A checkbox/region signal does not itself establish full legal compliance. Other regions require your terms/availability review before expanding the allowlist. Quick answers/static browsing remain global.
4. Create a Managed Turnstile widget. Allow only the final frontend hostname, set the action in the application to portfolio-chat. Keep the site key public and secret private. Real Siteverify hostname/action checks are required. Official test secrets return example.com without action; this application intentionally does not weaken production checks to accept that response. Tests mock the documented checks instead.
5. Authorize Cloudflare GitHub access only to aksensi/aksensi.github.io. Use the feature/conversational-portfolio branch for V2 Pages, never main. Do not add collaborators.

## Backend deployment
From C:\Akshay\Akshay - website\v2 (PowerShell users may need npm.cmd and npx.cmd):

```sh
npm ci
npm run check
npm test
npm run typecheck
npm run worker:build
npm run test:runtime
npx wrangler login
npx wrangler secret put GEMINI_API_KEY --config worker/wrangler.jsonc
npx wrangler secret put TURNSTILE_SECRET_KEY --config worker/wrangler.jsonc
npx wrangler secret put SESSION_SIGNING_SECRET --config worker/wrangler.jsonc
npx wrangler secret put IP_HASH_SECRET --config worker/wrangler.jsonc
```

Enter secrets through Wrangler's secure input or Cloudflare's Worker secret settings, not chat, source, Pages variables, shell arguments or public logs. Use independently generated cryptographically random >=32-byte signing and IP secrets. Use a password manager's random generator; never reuse the API key as a signing key.

Configure worker/wrangler.jsonc vars: exact ALLOWED_ORIGINS, TURNSTILE_HOSTNAMES, AI_ALLOWED_COUNTRIES, verified model ID, GEMINI_VERIFIED_DAILY_QUOTA, GEMINI_VERIFIED_RPM, GEMINI_VERIFIED_TPM. Set application GLOBAL_DAILY_REQUEST_BUDGET, GLOBAL_REQUESTS_PER_MINUTE and GLOBAL_TOKENS_PER_MINUTE to <=80% of their verified limits. GLOBAL_DAILY_TOKEN_BUDGET is an additional conservative cap; reserve >=anticipated input-byte budget per accepted request without exceeding daily product policy. Unknown/zero values fail closed. MAX_OUTPUT_TOKENS <=400 and MODEL_TIMEOUT_MS <=15000. Confirm selected model's thinking configuration and response schema in a budgeted smoke test before enabling public inference.

First deploy with AI_ENABLED=false:

```sh
npx wrangler deploy --config worker/wrangler.jsonc
```

Wrangler creates the SQLite-backed QuotaCoordinator namespace via migration v1. The single portfolio-global-v1 object coordinates the whole project's quota. Do not switch to random object names or a separate namespace per request. workers_dev and preview_urls remain false; do not expose a bypass URL. Verify the installed CLI commands with npx wrangler --help if Cloudflare changes its tooling.

## Frontend deployment
Create a Cloudflare Pages Git project named aksensi if available (otherwise choose a hostname and use it consistently):

- Repository: aksensi/aksensi.github.io
- Production branch: feature/conversational-portfolio
- Framework preset: None
- Root directory: repository root
- Build command: npm ci && npm run check && npm test && npm run typecheck && npm run build
- Output directory: dist
- Node version: 24
- Environment: SITE_URL=https://YOUR-ACTUAL-HOST.pages.dev; PUBLIC_LIVE_AI=false; INDEX_SITE=false
- Public Turnstile key: PUBLIC_TURNSTILE_SITE_KEY, never TURNSTILE_SECRET_KEY
- Service binding: PORTFOLIO_API -> akshay-portfolio-api (also declared in root wrangler.jsonc)

Pages Functions in functions/api are deployed by the Pages integration. Deploy Worker first so the service binding can resolve. For an initial static-only preview, omit the service binding until Worker exists; the Function returns a safe unavailable response. This is a deployment-configuration choice, never a reason to expose the Worker publicly.

Check /, /portfolio.html, /outside.html, /privacy.html, /chat, /portfolio#experience, /#experience migration, project/education dialogs, gallery, /api/health and /api/status. Keep indexation off to avoid duplicating V1. _headers enforces CSP and required protections for static responses. API responses have their own no-store/security headers.

## Enable live AI only after verification
After secrets, binding, quotas, model free eligibility, region/audience review and exact hostname/origin are verified: set Worker AI_ENABLED=true and deploy; build Pages with PUBLIC_LIVE_AI=true and the real site key. Run a single controlled relevant question that is NOT a curated FAQ and confirm one upstream generation, expected citations, verified session cookie, no credentials in browser assets, quota enforcement and graceful failure. Do not run broad live evals against production quota. Preview environments must remain AI off; do not share production provider credentials/bindings with automatic preview builds.

## Rollback and future domain
Kill switch first: deploy Worker AI_ENABLED=false, then PUBLIC_LIVE_AI=false on Pages if needed. Static FAQs remain available. Roll back Pages/Worker to the previous tested version; do not delete the Durable Object namespace to reset usage. Schema migration v1 is additive; preserve counter data. A .dev migration later changes SITE_URL, exact allowed origin, Turnstile hostname and Cloudflare domain/DNS settings; business logic and knowledge URLs remain relative. Do not redirect GitHub Pages until V2 is verified and you explicitly choose the cutover. Do not buy a domain for this proof of concept.

## Official references checked December 11, 2026
- https://ai.google.dev/gemini-api/docs/pricing
- https://ai.google.dev/gemini-api/docs/rate-limits
- https://ai.google.dev/gemini-api/terms
- https://ai.google.dev/api/generate-content
- https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
- https://developers.cloudflare.com/turnstile/troubleshooting/testing/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/durable-objects/platform/limits/
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/workers/platform/limits/

Current docs establish free-plan SQLite availability, but they do not prove your account quotas or hostname availability. Verify those in your dashboards.
