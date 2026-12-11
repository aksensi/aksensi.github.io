# AI guardrails

Prompt version: portfolio-1 (worker/src/prompt.ts). The brief's prompt is implemented as a compact, equivalent version preserving restricted purpose, trusted facts, instruction hierarchy, confidentiality, non-impersonation, bounded context, third-person tone, concise refusals and exact structured output. It is deliberately server-side and contains no credentials.

shared/core.js implements deterministic scope states IN_SCOPE, OUT_OF_SCOPE, AMBIGUOUS, MIXED_SCOPE, SUSPICIOUS and INSUFFICIENT_CONTEXT plus a zero-inference greeting. Security-sensitive/private requests and known unrelated deliverables terminate locally. Mixed requests receive clarification/refusal rather than forwarding an unsafe secondary task.

Technical aliases and lexical ranking retrieve public records only. Topic follow-ups require known topic state; the API stores only a topic ID and never accepts browser history. FAQ matching runs after scope/privacy gates. Twenty curated answers use zero model calls and can be tested offline.

The provider adapter sends one generation request with a server-owned model, JSON schema, single candidate, <=400 output tokens, bounded timeout and no tools. No retries or paid model fallback exist. Unknown model/limits/configuration disable live inference.

Output checks reject wrong fields/status/types, missing/unknown/out-of-context citations, arbitrary URLs, HTML, code fences, apparent secrets, first-person biography, oversized answers, unsupported numbers and unrelated suggested questions. Text is rendered safely. These checks do not prove semantic factual correctness; human review of nuanced generated answers remains required before release.

Known limitations: lexical English-only matching may over-refuse or miss disguised attacks; transcript-free topic memory cannot resolve every pronoun or comparison; generated answers can make nonnumeric unsupported claims despite citations. No generated cache is enabled. Live evaluation is opt-in and has not been run without explicit operator budget approval.
