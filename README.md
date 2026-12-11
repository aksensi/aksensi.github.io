# Akshay Vijay Khanna portfolio V2

Conversational entry point for the existing portfolio, retaining IBM Plex Mono and the forest/lime design. V1 remains on https://aksensi.github.io/ and is tagged v1.0.0. V2 is isolated under C:\Akshay\Akshay - website\v2 on feature/conversational-portfolio.

One repository, two deployment units: static HTML/CSS/JS frontend plus a TypeScript Cloudflare Worker behind a same-origin Pages Function. A SQLite Durable Object enforces hard global request/token budgets. Twenty curated FAQs and deterministic portfolio references work without any provider. Live AI is intentionally disabled until the owner configures verified free accounts and quotas. No framework migration or runtime npm dependencies.

## Local development

Node 24 and npm are required. PowerShell may require npm.cmd/npx.cmd.

```sh
npm ci
npm run check
npm test
npm run typecheck
npm run build
npm run worker:build
npm run test:runtime
npm run dev
```

Open http://127.0.0.1:4174/. The local static server does not dispatch Gemini requests. npm run worker:dev runs the real Worker locally with inference OFF. Mock provider tests exercise generated paths without keys. No live model calls are part of CI.

Routes: / Chat; /portfolio.html professional page; /outside.html personal gallery; /privacy.html. Clean aliases are configured for Pages. Old root fragments migrate to the professional page.

## Setup and documentation

Start with SETUP_CHECKLIST.md and docs/DEPLOYMENT.md. Other documents: REPOSITORY_ASSESSMENT, PRD, ARCHITECTURE, THREAT_MODEL, AI_GUARDRAILS, KNOWLEDGE_BASE, API, OPERATIONS, TEST_REPORT and MILESTONES. .env.example contains public build settings only; worker/.dev.vars.example contains dummy secret placeholders only. Actual secret files and generated tooling outputs are ignored and excluded from dist.

## Limitations

Cloudflare/Gemini production deployment, account-specific free quotas, real Turnstile and live-model grounding checks require operator configuration and have not been verified. English lexical scope/retrieval and output heuristics are not guarantees against hallucination or prompt injection. Only topic IDs are retained for follow-ups, not full conversation transcripts. Generated caching and streaming are deferred deliberately. Review provider regional/audience/data-use terms before enabling live answers. Lighthouse/Core Web Vitals and a full screen-reader/axe audit are not claimed. Existing site features remain available if chat fails.
