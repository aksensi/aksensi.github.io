# Recommendations: collection, review and publication

## Owner workflow

1. A colleague submits name, role, company, recommendation and optional LinkedIn profile through /testimonials.
2. The submission is stored privately with status pending. Cloudflare emails the owner its details and a **Review recommendation** button.
3. The button opens /review with a private signed token in the URL fragment. The review page removes the fragment from browser history and loads the record through a POST preview request. Merely opening or previewing the link makes no database change.
4. **Approve and publish** atomically changes pending to approved. **Reject** changes pending to rejected. A reviewed record cannot be changed by replaying the email decision link.
5. The portfolio reads GET /api/public-recommendations on page load. It returns approved records only, with an explicit public-field allowlist. Approval is visible on the next portfolio load without editing files, GitHub actions or a deployment. Rejection never displays publicly.

The owner does not need to tell the developer to approve anything. A fresh visitor gets the current approved feed; an already open portfolio can be refreshed. Existing notification emails sent before this workflow was deployed need a replacement review email.

## Private links

Review tokens are HMAC-signed with the existing backend signing secret, purpose-separated from chat session cookies, tied to one submission and valid for seven days. They travel in email and the browser fragment, not in HTTP request URLs or referrers. Review requests require the exact allowed Origin and JSON POST body. Tokens are never placed in local storage, application logs or the public feed. Email scanners cannot publish by issuing GET/HEAD requests or loading the preview. Decisions use an atomic conditional update, so concurrent opposite decisions have one winner. No Gemini call, chat verification session or AI quota is involved.

The link grants review of one submission. Do not forward it. Anyone with the valid private link can act on that submission until it is decided or expires. Inbox access remains restricted to the owner's Cloudflare account. Do not publish fictional, confidential or unverified statements.

## Owner fallback and removal

Open Cloudflare > Storage and databases > D1 SQLite Database > akshay-recommendations > Explore Data, then select recommendations. Changing a record's status to approved publishes it on the next page load; changing it to rejected hides it. This is also the self-service fallback for expired email links and removing an approved recommendation. Never expose this authenticated database interface through public routes.

To resend a private review email for a pending submission after its link expires, set its recommendation_email row to state pending, attempts 0 and next_attempt 0 in the authenticated Console. The 15-minute scheduled job sends a fresh expiring link. Do not change the recommendation's status merely to resend mail.

Inbox: https://dash.cloudflare.com/180219357d8f85864dc4dae0964c7226/workers/d1/databases/1b6d839b-95a7-42ac-a351-9b5b05cd2d57/studio

## Public display

The section sits below Technical Skills and above Education. It stays hidden with zero approved records, shows static cards with one or two, one animated row with three to five and two opposing rows with six or more on desktop. Touch devices, narrow screens and reduced-motion users get a manual row. Cards preserve original wording and safely render text; long entries open a dialog. The Pause and View all controls and subtitle were removed at the owner's request. Hover, focus, offscreen, tab visibility and dialog states still suspend motion.

The hidden section shell is included in production so the first database approval can reveal it without rebuilding. testimonials/data.json is an approved-only static fallback, initially empty; live approved records are merged without duplicates. No pending database rows or internal metadata are included in build output, knowledge data or Git. Source and network views of a public website can reveal its approved published content.

## Local samples

The ignored testimonials/demo.local.json contains explicitly fictional samples and is used only by npm run dev:testimonials on 127.0.0.1:4175. Every sample has mock true and approved false. Demo builds are rejected in CI or Cloudflare Pages. Production builds never copy this file or any mock recommendation. Local static forms do not send recommendations to production or pretend to succeed.

Configuration in testimonials/core.js: 25 pixels per second for row one, 22 for row two, five preview lines, 360 preview characters, motion from three records, two rows from six records. Keyboard and horizontal trackpad browsing are supported; hovering, focus and dialogs pause movement.

## Submission protection and privacy

Name, role, company (1 to 140 characters) and a 20 to 3,000 character recommendation are required. LinkedIn is optional and restricted to HTTPS personal-profile URLs. The form explains publication permission and links to privacy information. Server checks include exact Origin, strict JSON fields/body limits, a honeypot, single-use Turnstile verification with exact action/hostname, challenge replay prevention and atomic limits of three submissions per daily keyed IP, thirty overall per UTC day and one thousand pending records. There is no public inbox listing or unauthenticated approval endpoint.

Public API returns only id, name, designation, organization (company), recommendation, optional LinkedIn, public date and display metadata for approved rows. It never returns IP hashes, challenge hashes, email delivery metadata or review tokens. Review page uses textContent and safe links; notification HTML escapes submitted content. Publication requires an explicit owner decision, not a generated AI judgment.

Unpublished submissions are removed after 180 days by the scheduled maintenance job or subsequent submissions. Sent delivery metadata is removed after thirty days. Approved recommendations remain until the owner removes them. Emails have the recipient mailbox's retention. Requests for correction/removal go to the owner's contact email.

## Email delivery

The primary site is https://akshayvijaykhanna.dev. Cloudflare Email Sending uses SPF, DKIM, DMARC and bounce records for the owned domain. Sender: notifications@akshayvijaykhanna.dev. RECOMMENDATION_EMAIL is restricted to the owner's verified Gmail destination; sender and recipient never come from a form field. Existing free-tier accounts are retained; no extra API key or Gmail password is required.

A recommendation_email row is created in the same D1 transaction as the submission. waitUntil sends after storage; a temporary email failure does not reject or lose a saved recommendation. A private scheduled job retries every fifteen minutes, up to eight attempts, using atomic five-minute delivery leases. An interruption after provider acceptance but before marking sent can produce a duplicate email. Application logs contain neither submitted text, private links nor provider error bodies.

Review delivery status in the authenticated D1 Console:

```sql
SELECT recommendation_id,state,attempts,next_attempt,sent_at,last_code
FROM recommendation_email ORDER BY next_attempt;
```

All private storage schema is in worker/recommendations.sql. No new schema migration is needed for approval: the recommendations table already has pending, approved and rejected states. Backend deployment must precede frontend deployment. Tests use isolated SQLite and Miniflare; no fictional public recommendations are published for testing.

## Company field migration

New submissions require a company in the form, API and database insert trigger. Company is included in review notifications, the private review page and the approved public feed as organization. Earlier entries retain an empty company and remain reviewable; never infer a company for an existing author.

For an existing database, inspect PRAGMA table_info(recommendations), then apply worker/migrate-company.sql once before deploying the company-aware Worker. For a fresh database use worker/recommendations.sql, which already includes the company column and triggers. Do not apply the additive migration to a database that already has the column.

## Testimonials page

The public navigation label and page title are Testimonials. The cards and full-text dialog live at /testimonials above the submission form, with no testimonial section or sidebar link on the Portfolio page. Earlier /recommend and /recommend.html links redirect to /testimonials. Internal recommendation API paths, table names, token purposes and existing approval links remain compatible.

Zero approved testimonials keep the card display hidden. Real entries are published only after owner approval. Local preview at http://127.0.0.1:4175/testimonials uses ignored, explicitly labeled fictional samples; demo data never ships to production.
