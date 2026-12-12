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
