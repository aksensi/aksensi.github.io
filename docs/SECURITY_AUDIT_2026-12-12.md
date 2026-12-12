# Portfolio security review and test report

Date: December 12, 2026 (America/New_York)

## Outcome and scope

Reviewed the V2 frontend, Pages API proxy, private Worker, testimonial submission/email/review/publication pipeline, D1 SQL, session and review tokens, model adapter/guards, quotas, static build exclusions, deployment headers and dependency lockfile. V1 was not changed. No exploitable SQL injection or executable XSS was found in the paths and payloads tested. This is an application review with bounded testing, not a guarantee against every attack or a third-party penetration-test certification.

Fixed two verified hardening gaps and added safe service-failure handling, attack-focused regression coverage and CI coverage floors. No schema migration, production test entry or genuine testimonial approval was needed during this review.

## Changes: missing control, addition, benefit and prior exposure

| Before | Added | Benefit | What could happen without it |
|---|---|---|---|
| API/unknown-route responses lacked the static site's consistent security headers. | The Pages proxy now applies no-store, nosniff, restrictive CSP, deny-framing, HSTS, no-referrer, permissions restrictions and noindex to successful and error API responses. | Keeps API/error responses within a consistent browser policy. | API/error responses would lack those layers of browser defense; this alone did not demonstrate an XSS exploit. |
| Only saved testimonial submissions counted toward submission quotas; invalid verification attempts could repeatedly reach D1 and Siteverify. | Atomic request-attempt throttling before D1 queries and external verification, with fail-closed handling and a 60-second retry hint. | Bounds invalid-attempt amplification independently of successful-submission quotas. | Attackers could repeatedly consume verification calls and database reads without saving an entry. |
| Private-binding exceptions escaped normal response handling. | A sanitized 503 response with the same security headers. | Preserves hardening and avoids exposing internal exception details in application responses. | Outages could produce uncontrolled platform error responses outside the application's safe error contract. |
| Tests had no measured minimum coverage gate and lacked a complete submission/attack/publication runtime scenario. | Coverage reporting and 95% line / 85% branch / 95% function floors; SQL/XSS, metadata spoofing, transport failures, browser rendering and complete isolated runtime tests. | CI detects reduced coverage and regressions in those security contracts. | Regressions could pass narrower checks or reduce coverage unnoticed. |

Static pages also now send X-Frame-Options: DENY as a compatibility layer. Their existing CSP frame-ancestors 'none' already blocked the cross-origin frame test before this addition; this was not an original clickjacking bypass.

The attempt limiter reuses the existing atomic coordinator: up to 10 attempts/minute and 100/day per limiter identity, with shared global cheap-request caps of 120/minute and 4,000/day. Successful submissions retain separate 3/IP/day, 30/global/day and 1,000-pending limits. Shared networks and distributed traffic remain availability considerations. No Gemini inference budget is consumed by testimonial verification.

## Test results

- 266 unit/integration tests passed; zero failures or skips.
- 3 Cloudflare runtime tests passed; zero failures or skips.
- Total: 269 automated tests, including 27 added during this review.
- npm dependency audit: zero known vulnerabilities reported at the time of the review.
- Static content/routes/source checks, JavaScript syntax, formatting, TypeScript, Pages Functions build and Worker build all passed.

### Measured coverage

| Scope | Lines | Branches | Functions |
|---|---:|---:|---:|
| All instrumented backend/shared modules | 97.77% | 88.32% | 99.15% |
| Pages API proxy | 100% | 100% | 100% |
| Shared answer/retrieval/output guards | 99.72% | 94.48% | 100% |
| Testimonial validation/submission | 99.20% | 88.00% | 83.33% |
| Testimonial review/public feed | 94.57% | 85.71% | 100% |
| Session/body security helpers | 98.61% | 92.00% | 100% |
| Quota engine | 100% | 91.18% | 100% |

These percentages cover modules instrumented by the Node unit/integration run, not every frontend line or the entire deployed infrastructure. Cloudflare Durable Object/entrypoint wrappers execute in the separate runtime suite and are not included in those V8 percentages. DOM rendering checks execute extracted production rendering functions against DOM doubles; real Chrome checks supplement them. Coverage is not proof that every possible input is safe.

Run `npm run test:coverage` for coverage and CI floors. Run `npm run worker:build` followed by `npm run test:runtime` for the isolated Cloudflare tests.

## Attack and workflow coverage

| Area | Tested | Result / existing guard |
|---|---|---|
| SQL injection | Quote termination, OR 1=1 and DROP TABLE strings in author/company/quote through submission and publication. | Values persisted literally; table and row count remained intact. User values use bound SQL parameters. Conditional SQL fragments come from server constants. |
| Stored/DOM XSS and HTML/CSS injection | Script tags, image error handlers, SVG event handlers and style markup in chat rendering, author/role/company/quote, cards and full-text popup. | TextContent/createTextNode preserved literal text; no attacker markup was created. Email HTML escaped submitted strings. |
| Unsafe links and images | javascript/data URLs, credential-bearing links, invalid LinkedIn hosts, nonlocal/traversal images. | Existing URL/image restrictions rejected unsafe destinations; no malicious link/image was created in rendering tests. |
| Clickjacking | Cross-origin iframe from a temporary local page embedding the live Testimonials page. | Chrome refused to embed it under the site's existing frame policy. |
| Forged publication / CSRF | Missing, altered, expired and wrong-purpose review credentials; cross-origin approval; GET/HEAD email scanners; competing/replayed decisions. | Signed purpose-bound expiring token plus exact Origin and explicit POST decision; only one pending-state transition succeeds. |
| Pending-data privacy | Submission, read-only preview, approval and public feed; IP/challenge hashes. | Pending data stayed absent from the feed; publication required approval; internal hashes stayed private. |
| Spam / quotas / replay | Invalid verification attempts, token replay, simultaneous reservations, per-IP/global limits and fail-closed limiter failures. | Attempts are now bounded before verification; existing atomic storage and inference reservations remain enforced. |
| API trust boundary | Spoofed country/IP headers, unknown endpoints, unavailable binding, error statuses and cookie forwarding. | Proxy overwrites client metadata and allowlists routes; security headers now cover all handled API outcomes. |
| AI application guards | Prompt/role spoofing, private information requests, fabricated metrics, unsafe HTML/URLs, citation/schema failures, timeouts/provider failures and token budgets. | Existing deterministic gates, bounded request/output schemas, approved sources, no executable tools and quota controls passed. |
| Secrets / supply chain | Public artifact exclusions and secret-pattern checks, private Worker routing, exact dependency lock and npm audit. | No tested secret patterns/backend files in public build; no known dependency vulnerabilities reported. |
| Demo isolation | Local fictional entries versus production artifact and live approved feed behavior. | Samples remain ignored/local-only; no sample content is published or added to production D1. |

### Isolated end-to-end scenario

The runtime test sends HTTP requests through the actual bundled Worker with real Miniflare D1 and Durable Objects. It submits SQL/HTML attack strings, checks pending privacy, rejects a forged approval, previews without publishing, approves with a valid signed token, checks the public feed, rejects an opposite replay and exhausts invalid-attempt capacity without extra verification calls. Siteverify is mocked and only the expected external URL is permitted; Gemini and real email delivery are not invoked. Email escaping/delivery retries are tested separately with an in-memory mailbox and isolated SQLite.

## Existing protections retained

Prepared SQL with bound parameters; server-side required fields, lengths and strict JSON/body limits; honeypot; Turnstile hostname/action/age verification; single-use challenge hashes; exact Origin checks; Secure/HttpOnly/SameSite=Strict chat cookies; purpose-bound signed session/review tokens; atomic approval; pending-by-default testimonials; approved-only public projection; no transcript storage; keyed IP identifiers; fixed email recipient; escaped notification HTML; bounded model output with source validation; no model tools; API secrets kept server-side; global inference quotas and no paid fallback; allowlisted static artifacts.

## Limits and follow-up

- Names, roles, companies and LinkedIn links are self-reported, not identity verification. Owner review remains essential.
- Email review links are seven-day bearer credentials: anyone obtaining an unexpired link could review that specific entry. Do not forward them; mailbox security matters.
- Distributed abuse can still exhaust allowed capacity. Application rate limits are not a promise of DDoS immunity.
- Model hallucinations and novel prompt injection remain possible; model output is never allowed to run code, query D1 or approve testimonials.
- Live checks were low volume. Production destructive SQL, mass requests, paid inference, credential attacks and genuine approvals were deliberately excluded; attack payloads ran only in isolated databases/local samples.
- Third-party Turnstile, email and Gemini services were not independently penetration-tested; the full runtime chain mocks external verification and tests email/provider adapters separately.
- This review does not certify Cloudflare/GitHub/Google account access policies, MFA, mailbox security or the absence of historical secrets in every Git object.
- Public text, photos and delivered browser code remain downloadable by design. Gitignore excludes nonessential source inputs; it does not make public website content private.

## References

- [OWASP SQL Injection Prevention](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html): separate query structure and bound values.
- [OWASP DOM XSS Prevention](https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html): safe DOM output methods for untrusted text.
- [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/): static `_headers` rules do not cover Pages Function responses; functions must set their own headers.
