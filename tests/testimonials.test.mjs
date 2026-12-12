import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import {
  approvedTestimonials,
  safeLink,
  safeImage,
  initials,
  testimonialRows,
  previewText,
  mayAnimate,
} from "../testimonials/core.js";
const item = (id = "test-1", extra = {}) => ({
  id,
  name: "Test author",
  designation: "Test role",
  recommendation: "An authorized recommendation.",
  approved: true,
  ...extra,
});
test("Testimonials: production excludes unapproved and fictional records even when marked approved", () => {
  const selected = approvedTestimonials([
    item("real"),
    item("pending", { approved: false }),
    item("mock", { mock: true }),
    item("text-flag", { approved: "true" }),
  ]);
  assert.deepEqual(
    selected.map((x) => x.id),
    ["real"],
  );
});
test("Testimonials: local demo permits labeled samples but not pending real recommendations", () => {
  const selected = approvedTestimonials(
    [
      item("mock", { mock: true, approved: false }),
      item("pending", { approved: false }),
    ],
    { demo: true },
  );
  assert.equal(selected.length, 1);
  assert.equal(selected[0].mock, true);
  assert.equal(selected[0].approved, false);
});
test("Testimonials: duplicates and malformed entries fail closed", () => {
  assert.throws(() => approvedTestimonials([item(), item()]));
  assert.throws(() => approvedTestimonials([item("bad id")]));
  assert.throws(() =>
    approvedTestimonials([item("empty", { recommendation: " " })]),
  );
  assert.throws(() => approvedTestimonials({}));
});
test("Testimonials: stable ordering and original recommendation paragraphs are preserved", () => {
  const text = "First paragraph.\n\nSecond paragraph.";
  const rows = approvedTestimonials([
    item("second", { displayOrder: 2 }),
    item("first", { displayOrder: 1, recommendation: text }),
  ]);
  assert.equal(rows[0].id, "first");
  assert.equal(rows[0].recommendation, text);
});
test("Testimonials: optional fields normalize safely", () => {
  const result = approvedTestimonials([item()])[0];
  assert.equal(result.organization, "");
  assert.equal(result.profileImage, null);
  assert.equal(result.linkedinUrl, null);
});
test("Testimonials: unsafe external URLs and credential-bearing links are rejected", () => {
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,test",
    "https://user:pass@example.com",
    "//example.com",
    "not a url",
  ])
    assert.equal(safeLink(value), null);
  assert.equal(
    safeLink("https://www.linkedin.com/in/example"),
    "https://www.linkedin.com/in/example",
  );
});
test("Testimonials: images are local and traversal-free", () => {
  for (const value of [
    "https://example.com/photo.jpg",
    "/assets/testimonials/../private.webp",
    "/assets/testimonials/file.svg",
    "//evil.test/a.jpg",
  ])
    assert.equal(safeImage(value), null);
  assert.equal(
    safeImage("/assets/testimonials/author-one.webp"),
    "/assets/testimonials/author-one.webp",
  );
});
test("Testimonials: initials handle long names, whitespace and single names", () => {
  assert.equal(initials("  Sample   Colleague Three "), "SC");
  assert.equal(initials("Author"), "A");
  assert.equal(initials(""), "");
});
test("Testimonials: zero, one, two and five records remain one row; six use disjoint rows", () => {
  for (const count of [0, 1, 2, 5])
    assert.equal(
      testimonialRows(Array.from({ length: count }, (_, i) => item("row-" + i)))
        .length,
      1,
    );
  const records = Array.from({ length: 8 }, (_, i) => item("row-" + i));
  const rows = testimonialRows(records);
  assert.equal(rows.length, 2);
  assert.equal(new Set(rows.flat().map((x) => x.id)).size, 8);
  assert.equal(testimonialRows(records, true).length, 1);
});
test("Testimonials: short text stays intact and long text gets a bounded preview", () => {
  assert.deepEqual(previewText("Short."), { text: "Short.", shortened: false });
  const long = previewText("Sample words. ".repeat(200));
  assert(long.shortened);
  assert(long.text.length <= 363);
  assert(long.text.endsWith("..."));
});
test("Testimonials: every pause reason prevents automatic movement independently", () => {
  assert(mayAnimate({ hover: false, focus: false, permanent: false }));
  for (const key of [
    "hover",
    "focus",
    "interaction",
    "permanent",
    "offscreen",
    "hidden",
    "dialog",
    "manual",
  ])
    assert.equal(mayAnimate({ [key]: true }), false);
  assert.equal(mayAnimate({ hover: false, permanent: true }), false);
});
test("Testimonials: production output has no samples and hides the empty section", async () => {
  const data = JSON.parse(
    await readFile("dist/testimonials/data.json", "utf8"),
  );
  assert.equal(data.preview, false);
  assert(data.items.every((x) => x.approved === true && !x.mock));
  const files = await readdir("dist/testimonials");
  assert(!files.some((x) => /demo|local|fixture/.test(x)));
  const html = await readFile("dist/testimonials.html", "utf8");
  if (!data.items.length) {
    const section = html.match(/<section[^>]*id="testimonials"[^>]*>/)?.[0];
    assert(section && /\bhidden(?:\s|>)/.test(section));
  }
  const kb = await readFile("knowledge/bundle.json", "utf8");
  assert(!kb.includes("Sample colleague"));
});
test("Testimonials: cards belong above the submission form and never load on the portfolio", async () => {
  const html = await readFile("testimonials.html", "utf8");
  assert(
    html.indexOf('id="testimonials"') < html.indexOf('id="recommend-form"'),
  );
  assert(html.includes("testimonials/testimonials.js"));
  assert(html.includes("Share a testimonial"));
  for (const page of [
    "portfolio.html",
    "index.html",
    "outside.html",
    "privacy.html",
  ])
    assert(
      !(await readFile(page, "utf8")).includes("testimonials/testimonials.js"),
    );
  assert(
    !(await readFile("portfolio.html", "utf8")).includes(
      'id="recommendations"',
    ),
  );
  const redirects = await readFile("_redirects", "utf8");
  assert(redirects.includes("/recommend /testimonials 301"));
});
