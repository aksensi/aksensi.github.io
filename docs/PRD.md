# V2 product requirements

Audience: recruiters, hiring managers, engineers and collaborators exploring Akshay Vijay Khanna. Goal: answer portfolio questions with concise evidence and trusted links, without requiring a model for common questions.

Chat is the first-class default page in V2. Portfolio and Outside of work remain one-click destinations; V1 remains deployed separately. Preserve IBM Plex Mono, forest/lime themes, cursor identity, native dialogs, filters and gallery. Support 320-430px phones and desktop, keyboard operation, visible focus, polite completed-message announcements, reduced motion and a safe static alternative.

The assistant must identify itself as an assistant, use third-person facts from public approved knowledge, avoid awards/grades/private resume content, and never operate as a general model proxy. Curated questions cost zero inference requests. An uncached eligible question consumes at most one provider request. No streaming, uploads, accounts, voice, web fetching or tool execution.

Live inference requires valid request schema, allowed origin, successful Turnstile verification, short-lived signed session, eligible region/adult confirmation, local scope gate, sufficient retrieved records and an atomic quota reservation. Failure at any required dependency must prevent inference. No automatic retry, paid provider or enabled billing.

Release criteria: local/static functionality and security tests pass; operator configures and verifies free-tier account/model quotas and secrets; Pages and private Worker deploy; controlled live smoke test confirms grounding, sources, rates and failure paths. M6 cannot be called complete before those account-dependent checks. M7 traffic tuning and M8 custom-domain migration are future work.
