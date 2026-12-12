# What Akshay needs to do

The application is prepared locally. These account-owned steps are needed before live Gemini deployment; no secret needs to be pasted into chat.

- [ ] Cloudflare: sign in, verify email/account eligibility and confirm the Free plan.
- [ ] Google AI Studio: create a dedicated unpaid portfolio project and restricted API key. Keep billing disabled.
- [ ] In AI Studio, record the exact free-tier model ID, daily request limit, RPM and TPM. Check model JSON support and regional availability. Share only these non-secret settings when needed.
- [ ] Review Gemini's current audience/data-use/region terms. The initial live feature is intended for an adult professional audience and US-only; quick answers remain global.
- [ ] Turnstile: create a Managed widget for the actual Pages hostname. Save its public site key and server secret separately.
- [ ] Cloudflare Pages: connect only this GitHub repository and choose feature/conversational-portfolio as the V2 production branch. Reserve akshayvijaykhanna.pages.dev if available; otherwise pick a name.
- [ ] Authenticate Wrangler using your browser or an appropriately scoped deployment credential; do not send credentials through chat.
- [ ] Store GEMINI_API_KEY, TURNSTILE_SECRET_KEY, SESSION_SIGNING_SECRET and IP_HASH_SECRET in Worker secrets. Use independent random signing/IP secrets.
- [ ] Deploy the Worker AI off, verify the SQLite binding, and add the PORTFOLIO_API Pages service binding.
- [ ] Set the actual SITE_URL, origin/hostname allowlists, public Turnstile key and conservative budgets from your verified limits. Frontend output is dist; framework None; Node 24.
- [ ] Review the public facts and privacy notice, then enable live inference for a small budgeted smoke test. No automatic paid model fallback.
- [ ] Leave GitHub Pages V1 online until you approve a cutover. A custom .dev domain is optional later and is not needed now.

Exact commands and dashboard settings: docs/DEPLOYMENT.md. V1 is tagged v1.0.0. Do not merge the feature branch into main merely to preview it.
