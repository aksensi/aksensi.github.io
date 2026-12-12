# Professional recommendations

Placement: Portfolio only, below Technical Skills and above Education. No new framework, backend, paid service, analytics or Gemini requests. The forest/lime tokens and IBM Plex Mono are inherited from the portfolio.

## Publication and authenticity

`testimonials/data.json` is the single canonical production dataset. It starts empty. Add only the original wording supplied by a genuine author and explicitly approved for publication. Obtain permission for the attribution, professional title, organization and any photograph. Keep pending private quotations outside the public repository; `approved: false` prevents display but does not make committed source private.

Each record needs a unique `id`, `name`, `designation`, `recommendation`, and boolean `approved`. Optional fields: `organization`, `relationship`, `profileImage`, `linkedinUrl`, `recommendationUrl`, `date`, `displayOrder`, `featured`. URLs must be absolute HTTP(S) without credentials. Photos must be authorized local files at `/assets/testimonials/author-name.webp` or `.avif` (JPG/PNG also supported). Add the `/assets/testimonials/` parent directory and each authorized image to the repository allowlist deliberately. Initials appear when there is no photo or an image fails.

Example schema (replace all placeholders with real, approved information before setting approved true):

```json
{
  "id": "recommendation-001",
  "name": "[Authorized author name]",
  "designation": "[Authorized professional title]",
  "organization": "[Authorized organization]",
  "relationship": "[Professional relationship]",
  "recommendation": "[Original recommendation text, preserving paragraphs]",
  "approved": false,
  "displayOrder": 1
}
```

Production builds sanitize the canonical data and exclude `mock: true` even if someone also marks it approved. An empty approved dataset removes the whole section and sidebar entry from generated HTML. The browser applies the approval filter again. Duplicate IDs or malformed approved entries fail the build. No testimonial data is added to AIM's knowledge automatically.

## Local demo

Run `npm run dev:testimonials` and open `http://127.0.0.1:4175/portfolio.html#recommendations`. It reads ignored `testimonials/demo.local.json`. Every example must have `mock: true` and should have `approved: false`; use plainly fictional names such as Sample colleague 01. The file is deliberately never committed or copied to output. This workspace already contains six labeled fixtures. In a fresh clone, create that local file using the same record schema before running the command.

The preview shows a prominent fictional-content banner and a Sample testimonial label on every card. Demo build mode is rejected when CI or CF_PAGES is set, and demo records cannot render on non-loopback hosts. Never upload a demo dist directory. Normal `npm run build` always returns to the production dataset and removes the local examples. Normal `npm test` rebuilds production output; if a demo server is open, restart it after testing to restore the local preview.

## Interaction and animation

`testimonials/core.js` holds the shared configuration. Defaults: 25 px/s first row, 22 px/s second row, five preview lines, 360-character text preview, three records minimum for motion, six for two rows. One or two recommendations use static cards. Six or more split into disjoint alternating rows. Touch devices, widths below 760px and reduced-motion users get one manually scrollable row containing every unique recommendation.

Each visual sequence includes its trailing gap. ResizeObserver measures that complete width to derive travel distance and duration, avoiding a hardcoded seam. The duplicate is presentation-only, aria-hidden and removed from tab order. Its pointer Read more action remains usable; closing returns focus to the visible View all control. No extra endorsements or reviewer counts are implied.

Hover and keyboard focus pause each row. Manual Pause persists until Play is clicked, independently of hover. View all offers a stationary responsive grid with every unique record. Horizontal trackpad gestures and left/right arrows on a focused row seek the CSS animation timeline and briefly pause it, then resume from the new position. Vertical wheel scrolling is left untouched. Native swipe scrolling is used on touch devices. No mouse dragging is added, preserving text selection and links.

Offscreen sections and hidden tabs pause movement. A dialog pauses all rows, uses native showModal focus trapping and Escape dismissal, and restores focus to the trigger. Full recommendations preserve paragraphs. Read more appears only when the character preview or actual five-line clamp truncates the text. Borders and fades use theme tokens; reduced motion disables animation and hover movement.

## Validation and limits

Node tests cover approvals, sample exclusion, malformed/duplicate IDs, optional fields, safe URLs/images, initials, zero/one/two/many records, previews, independent pause reasons, build exclusion and correct placement. Native browser review covers the rendered cards and dialog interactions. Real touchscreen gestures and formal assistive-technology auditing need device testing; desktop touch layouts are approximations. No genuine recommendations exist yet, so the production section remains hidden.

Reference reviewed: https://www.ryanshumway.com/ on December 11, 2026. Its current section is a single rotating quote card with initials, next/previous controls and five selectors, rather than the two-row marquee described in the feature brief. This implementation uses the brief's requested marquee, borrowing only the calm quote/author hierarchy.

## Implementation review, December 11, 2026

125 Node tests passed; JavaScript syntax checks, backend TypeScript checks and Cloudflare Pages Functions compilation passed. Native Chrome review captured the desktop dark/light cards and dialog, plus 375 px and 320 px responsive views. Checked persistent Pause/Play, View all/return, left/right keyboard browsing in the mobile row, full multi-paragraph dialog display and Escape dismissal. Desktop motion was observed progressing into the repeated sequence without a blank seam.

The browser captures are displayed in the work session. No exportable image files were created. Physical touchscreen gestures and an actual reduced-motion browser preference were not verified; the CSS/media logic and independent pause-state tests cover the implemented fallback. Native dialog focus behavior is used; a formal screen-reader audit remains outstanding.


## Recommendation submissions

`/recommend.html` is a separate page after Outside of work. Name, role and 20 to 3,000 characters of recommendation are required. A LinkedIn personal profile URL is optional. Visitors grant publication permission in the form; submissions remain pending until manually reviewed. There are no AI calls or chat-session dependencies.

The private Worker accepts POST `/api/recommendations` through the existing Pages service binding. It checks origin, request size and schema, required fields, safe LinkedIn URLs, a honeypot and a single-use Turnstile token with the exact hostname and `portfolio-recommendation` action. Its atomic database insert also prevents duplicate challenge use, caps submissions at 3 per daily keyed IP and 30 total per UTC day, and caps the pending inbox at 1,000 rows. Errors never erase entered text. No public list/read/update endpoint exists. No new secrets, third-party form service, collaborator or paid plan is required.

The inbox is the private D1 database **akshay-recommendations**, bound only to the backend as `RECOMMENDATIONS_DB`. Schema is in `worker/recommendations.sql`. Unpublished rows older than 180 days are removed on subsequent submissions; run the equivalent cleanup from the authenticated Console if there has been no traffic. Application logs do not contain form contents or raw IP addresses. Publication and form consent do not verify the submitter's identity; validate authenticity before approval.

### Review and publish a genuine recommendation

1. Open Cloudflare > Storage and databases > D1 SQLite Database > akshay-recommendations > Explore Data. Only your account can access this inbox.
2. Read pending rows in the `recommendations` table and verify the person and content. Do not publish unverified, fictional or confidential statements.
3. Add the approved text to `testimonials/data.json`: use a stable unique `id`; map `name` directly, `role` to `designation`, `recommendation` directly and optional `linkedin` to `linkedinUrl`; set `approved: true`, `mock: false`. Keep the author's wording. Do not copy `ip_hash` or `token_hash` into public files.
4. Run the normal tests and deploy the V2 branch. The section is absent with zero approved entries, static with one or two, one animated row with three to five, and two opposing rows with six or more on desktop. Touch and reduced-motion users get manual browsing. Updating a D1 row alone does not publish it.
5. Mark the private inbox row approved after publication, or rejected if unsuitable. Approved public entries remain until removed; remove a public entry from `testimonials/data.json` and redeploy to take it down.

Dashboard inbox: https://dash.cloudflare.com/180219357d8f85864dc4dae0964c7226/workers/d1/databases/1b6d839b-95a7-42ac-a351-9b5b05cd2d57/studio

Local static preview deliberately does not submit to production or pretend a submission succeeded. Submission endpoint tests use an isolated in-memory SQLite database and simulated Turnstile responses; no fake recommendations are sent to the production inbox.


## Email notifications and custom domain

The primary site is https://akshayvijaykhanna.dev. Production pages.dev links redirect to the primary site, while the API temporarily permits both owned origins for cached clients. The existing Managed Turnstile widget must include the new hostname; no wildcard or challenge-mode change is required.

Cloudflare Email Sending is onboarded for akshayvijaykhanna.dev with SPF, DKIM, DMARC and bounce DNS records. The Worker `RECOMMENDATION_EMAIL` binding is restricted to the owner's verified Gmail destination. Sender is notifications@akshayvijaykhanna.dev. Recipient and sender come from deployment configuration, never form input. No Gmail password, extra API key or paid plan is needed. The notification contains name, role, recommendation, optional LinkedIn URL, submission ID and a link to the authenticated Cloudflare inbox. It does not approve or publish the recommendation. Reply-by-email approval is not implemented.

A `recommendation_email` row is created in the same D1 transaction as each recommendation. Sending runs through `waitUntil` after storage; failure does not reject or lose the saved recommendation. A private scheduled job retries due notifications every 15 minutes, up to 8 attempts, with atomic five-minute delivery leases. A crash between provider acceptance and marking a row sent can produce a duplicate notification; this is an at-least-once queue. No submitted text or email-provider error body is logged. The scheduled job also removes expired unpublished recommendations after 180 days and sent delivery rows after 30 days. Delivered emails have the recipient's mailbox retention.

In the private D1 Console, inspect delivery status using:

```sql
SELECT recommendation_id,state,attempts,next_attempt,sent_at,last_code FROM recommendation_email ORDER BY next_attempt;
```

After resolving a delivery issue, manually reset a specific failed row's attempts and next_attempt in the authenticated console. This never changes recommendation approval. Never expose this table through public routes. New schema additions are additive and in worker/recommendations.sql.
