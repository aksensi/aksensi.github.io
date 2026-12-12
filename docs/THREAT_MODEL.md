# Threat model

Assets: credentials, limited provider quota, approved knowledge integrity, reputation, visitor privacy and portfolio availability. Trust boundaries: anonymous browser -> Pages proxy -> private Worker -> singleton coordinator/provider. Browser text and model text are untrusted. Only reviewed facts and server configuration are authoritative.

| Threat | Implemented mitigation | Residual risk |
|---|---|---|
| Key extraction | Worker secrets; frontend build allowlist/scanning; no secrets in prompt | Operator can still accidentally commit secrets; rotate immediately |
| Direct API calls / spoofed headers | Worker public routes disabled; private binding overwrites platform metadata; signed session and exact Origin | Misconfigured Cloudflare routes/bindings could defeat network assumptions |
| Bots and token replay | Siteverify hostname/action/time checks; atomic challenge-hash claim; session cookie | Turnstile is not proof of identity; distributed humans/bots can still consume allowed quota |
| Distributed quota exhaustion | One atomic SQLite coordinator, global day/minute/token caps, fail closed | Attackers may exhaust the allowed budget; FAQs remain available |
| Oversized body / fake history | 8 KiB streaming body limit, 1,000 character message limit, exact fields | Rate/CPU limits can still be reached before validation under high traffic |
| Session reset abuse | Reset does not clear counters; IP/global caps supplement session caps | NAT/shared addresses can affect legitimate visitors |
| Concurrent requests | transactionSync reservations, per-session/global leases | Leases recover after crashes; no guarantee of service availability |
| Prompt injection / role spoofing | Deterministic gate, no client roles, server prompt, no tools, output/schema/source checks | Heuristics have false positives/negatives; model can still hallucinate |
| XSS / model URLs | textContent rendering, restricted registry, CSP, no arbitrary URL fetching | Unsafe future rendering changes need review |
| Knowledge poisoning / stale claims | Public-source generator, approved flags, checksum, source/link validation | Human review still required when facts change |
| Private data / excessive logging | No transcript storage; daily keyed IP IDs; metadata-only events; logging disabled by default | Cloudflare/Google handle data under their own terms |
| Unintended cost | AI off, zero budgets, no paid fallback, operator verifies Free plan | Application cannot inspect billing status; operators must not enable billing |
| Supply chain | Minimal runtime dependencies; exact dev lockfile; npm audit | Upstream tooling remains a dependency |

Retain pseudonymous counters/idempotency <=48 hours, topic <=30 minutes, challenge hash <=10 minutes; request-time cleanup plus hourly DO alarm. Logging remains disabled by default. Do not log raw prompts, tokens, cookies, IPs, provider bodies or secrets. Public source means system-policy text is not confidential infrastructure; it intentionally contains no secrets.

## December 12, 2026 review

See [the measured security review](SECURITY_AUDIT_2026-12-12.md). Pages API responses now receive their own security headers, including safe errors; `_headers` alone only covers static assets. Testimonial attempts are atomically throttled before D1 reads and external verification, in addition to successful-submission limits. CI requires at least 95% line, 85% branch and 95% function coverage of the instrumented backend/shared modules. SQL/HTML payloads are regression-tested through isolated submission, email and approval; browser framing and literal rendering were checked separately.
