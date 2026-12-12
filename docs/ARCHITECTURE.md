# Architecture and decisions

```mermaid
flowchart TD
 Browser[Browser: pages, FAQ, in-memory conversation] --> Static[Cloudflare Pages static files]
 Browser --> Proxy[Same-origin Pages Function /api/*]
 Proxy --> Worker[Private Worker service binding]
 Worker --> Gate[Schema, verified session, scope, retrieval]
 Gate --> Quota[Singleton SQLite Durable Object]
 Quota --> Provider[One bounded Gemini request]
 Provider --> Validate[Schema, citation and output validation]
 Validate --> Browser
 Worker --> Turnstile[Cloudflare Siteverify]
```

## Repository decision
One repository, independent deployment units. The root static site/chat/shared directories form the frontend; worker/src is the TypeScript API; functions/api is a narrow same-origin service-binding proxy. knowledge/bundle.json is generated from public HTML and content.js. tests and tests-runtime are development-only. The static build is an explicit allowlist; it does not ship worker code, docs, tests, prompts, environment files or source resumes. The GitHub source branch is public; source policy code is not a secret. Credentials never belong in source.

A monorepo prevents source-ID, knowledge and API-contract drift for a single-maintainer project. Separate repositories remain possible if teams or release ownership diverge. No React migration, agent framework, runtime SDK, embeddings or vector service is needed. Dev tools are exact-version pinned in package-lock.json.

## Lifecycle and trust
Browser FAQ requests never need the API. Unrecognized portfolio questions use a clearly labeled deterministic reference while inference is off. With live AI enabled, Turnstile runs automatically, showing a challenge only if needed; /api/session validates the hostname/action/time and atomically claims the token hash before setting a 30-minute Secure/HttpOnly/SameSite=Strict cookie. The frontend never receives the cookie value.

The Pages Function overwrites geographic/IP headers using platform values. The Worker has workers_dev=false and preview_urls=false and is exposed only through its service binding. POSTs require an exact allowed Origin in addition to session authentication; CORS is not treated as authorization. Unknown or restricted countries fail closed. There is no wildcard production origin.

The singleton coordinator transactionally handles counters, token reservations, leases and idempotency. Request counts stay consumed after a dispatch attempt, including errors/timeouts. Lease expiry is 30 seconds; provider timeout is capped at 15 seconds. Counters use Pacific-day windows, while infrastructure free limits are separately monitored on their documented windows. IP identifiers are keyed and rotated by day.

No browser assistant messages or history are accepted. Follow-ups use a stored record/topic ID, expiring with the session. This intentionally supports bounded topic follow-ups rather than full arbitrary transcript memory. Reset clears topic only, not quotas.

The server supplies the system prompt and a maximum of six approved retrieved records within 7,000 context characters. Conservative byte-based token reservations include prompt/output headroom; they are estimates, not tokenizer measurements. The model has no tools. Sources are IDs resolved by the backend and checked again against the public registry by the UI. Rendering uses text nodes and limited bold parsing, never model HTML.

## Routes and migration
V2 / is chat, /portfolio.html is the original page, /outside.html stays compatible, /privacy.html explains processing. Pages aliases /chat, /portfolio, /outside-of-work, /privacy are configured in _redirects. Old /#experience etc migrate using shared/legacy-routes.js; #skills maps to #expertise. Native #project-* links are preserved. V1's GitHub origin is untouched. No domain is hardcoded in business logic; SITE_URL supplies built canonical URLs.

## Deliberate limits
No generated-response cache in the initial release: curated answers provide call avoidance without storing visitor text or distributing an unreviewed generated answer across sessions. No token streaming; responses are validated completely first. No complete factual-proof guarantee is claimed. Model availability, thinking behavior, JSON support and free eligibility must be confirmed for the chosen model before enabling it.
