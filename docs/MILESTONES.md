# V2 milestone record

M0 through M5 were implemented incrementally in an isolated feature checkout. V1 and its main deployment remain intact. Every milestone below records objective, implementation, files, decisions, checks, security/cost implications and outstanding limits. Exact executed commands/results are in TEST_REPORT.md.

## M0: discovery and architecture
Objective: understand/preserve the existing site. Created REPOSITORY_ASSESSMENT.md; inspected tracked files, source data, routing, styles, build and workflow. Tagged V1 and created a feature branch. Decisions: vanilla extension, monorepo with independent deployment units, reviewed public facts only. Checks: repository inventory and clean base state. No inference/account cost. Remaining account-specific limits cannot be inferred locally.

## M1: conversational frontend
Created Chat homepage, chat/chat.js, chat/chat.css, shared/theme and migration scripts, privacy.html and local dev server; mapped the original index to portfolio.html and modified outside.html navigation/refinement.css/build. Decisions: native semantic HTML, in-memory conversation, no widget/framework, safe text rendering, sticky composer and static alternatives. Added route/nav/syntax/contrast/public-build checks and manually reviewed desktop/320/375px. Checks passed as listed in report. No API key in browser. Physical keyboards/screen-reader and complete accessibility audit remain unverified.

## M2: knowledge and deterministic answers
Created scripts/knowledge.mjs, knowledge/bundle.json, shared/core.js, 20 FAQs and deterministic evaluation dataset. Modified build/check scripts. Decisions: derive 49 records from existing approved public website, source registry/checksum, lexical aliases/retrieval, no embeddings/cache service. Added FAQ, retrieval, citation, privacy, scope and third-person regressions. Checks passed. Zero provider calls for curated answers. Owner reviews any future changes; generated answers still need human validation.

## M3: secure backend foundation
Created Worker request/config/security modules, quota engine/SQLite adapter, Pages proxy and Wrangler configs. Decisions: private service binding, same-origin HttpOnly sessions, Siteverify plus atomic replay claim, singleton budget/leases, no transcript storage, independent preview binding disabled. Added schema/auth/origin/region/session/quota/replay/outage tests and actual Miniflare SQLite integration. Typecheck/Worker/Function builds and tests passed. Secrets absent, inference off, no resources provisioned. Real Cloudflare configuration remains pending.

## M4: Gemini and policy
Created isolated Gemini REST provider and versioned server prompt. Implemented strict output/source checks, no tools, no retries, bounded input/output/timeout, topic-only authenticated follow-ups, fail-closed budgets and region/audience checks. Added mock provider generation/timeout/malformed-output/zero-call tests. Checks passed using mock responses only; no AI quota consumed. Actual free model compatibility and nuanced generated factuality remain pending budgeted live smoke testing.

## M5: validation and documentation
Created tests/, tests-runtime/, evaluations/, CI v2 workflow, lint/format/type checks, README and all documents in docs. Updated allowlist to prevent accidental new-file exposure. 104 Node tests plus 1 SQLite runtime test passed; build, type, syntax, format and npm audit passed. Existing catalog/data/case wiring validated; browser reviewed navigation/chat/preserved portfolio. No secrets/production keys in CI. Full automated browser/a11y/performance certification is explicitly not claimed.

## M6: Cloudflare proof of concept deployment -- pending operator setup
Prepared SETUP_CHECKLIST.md, DEPLOYMENT.md, secrets examples, free defaults, private Worker and Pages configs. The owner supplies account access/eligibility, model and verified limits, secrets, actual hostname/origin and terms review. No deployment is claimed and no paid plan is enabled. Only after configured deployment and a controlled live smoke test can this milestone close.

## M7: post-deployment hardening -- future
Requires real traffic and explicitly approved samples. OPERATIONS.md covers measurements, kill switch, key rotation, rollback and false-refusal review. No traffic/data or production performance results exist yet.

## M8: custom .dev migration -- future
Requires owner's explicit domain acquisition/cutover approval. Update domain/DNS, origins, Turnstile hostname and built canonicals; retain relative internal URLs and knowledge. Do not buy or redirect V1 now.
