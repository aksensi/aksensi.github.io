import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import "./knowledge.mjs";
import { approvedTestimonials } from "../testimonials/core.js";
const root = new URL("../", import.meta.url),
  out = new URL("dist/", root);
const demoTestimonials = process.env.TESTIMONIALS_DEMO === "true";
if (demoTestimonials && (process.env.CF_PAGES || process.env.CI))
  throw Error("Demo testimonials are local-only");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of [
  "index.html",
  "portfolio.html",
  "privacy.html",
  "recommend.html",
  "styles.css",
  "editorial.css",
  "refinement.css",
  "content.js",
  "app.js",
  "outside.html",
  "outside.css",
  "outside.js",
  "404.html",
  ".nojekyll",
  "assets",
  "chat",
  "shared",
  "recommend",
  "_headers",
  "_redirects",
  "robots.txt",
])
  await cp(new URL(name, root), new URL(name, out), { recursive: true });
await cp(
  new URL("knowledge/bundle.json", root),
  new URL("chat/knowledge.json", out),
);
// Public builds never copy local samples or unapproved recommendations.
const testimonialSource = new URL(
  demoTestimonials ? "testimonials/demo.local.json" : "testimonials/data.json",
  root,
);
const testimonialItems = approvedTestimonials(
  JSON.parse(await readFile(testimonialSource, "utf8")),
  { demo: demoTestimonials },
);
await mkdir(new URL("testimonials/", out), { recursive: true });
for (const file of ["core.js", "testimonials.js", "testimonials.css"])
  await cp(
    new URL("testimonials/" + file, root),
    new URL("testimonials/" + file, out),
  );
await writeFile(
  new URL("testimonials/data.json", out),
  JSON.stringify({ preview: demoTestimonials, items: testimonialItems }),
);
if (!demoTestimonials && !testimonialItems.length) {
  const portfolioPath = new URL("portfolio.html", out);
  let portfolio = await readFile(portfolioPath, "utf8");
  portfolio = portfolio
    .replace(
      /\s*<!-- recommendations:start -->[\s\S]*?<!-- recommendations:end -->/,
      "",
    )
    .replace(/<a[^>]*data-recommendations-link[^>]*>.*?<\/a>/, "");
  await writeFile(portfolioPath, portfolio);
}
const site = process.env.SITE_URL || "http://localhost:4174";
if (!/^https?:\/\/[^/]+\/?$/.test(site))
  throw Error("SITE_URL must be an origin");
const origin = site.replace(/\/$/, "");
await writeFile(
  new URL("chat/config.json", out),
  JSON.stringify({
    liveAI: process.env.PUBLIC_LIVE_AI === "true",
    turnstileSiteKey: process.env.PUBLIC_TURNSTILE_SITE_KEY || "",
  }),
);
for (const page of [
  "index.html",
  "portfolio.html",
  "outside.html",
  "privacy.html",
  "recommend.html",
]) {
  const path = page === "index.html" ? "/" : "/" + page;
  let html = await readFile(new URL(page, out), "utf8");
  html = html
    .replace(/<link rel="canonical"[^>]*>/g, "")
    .replace(/<meta property="og:url"[^>]*>/g, "");
  html = html.replace(
    "</head>",
    `<link rel="canonical" href="${origin}${path}"><meta property="og:url" content="${origin}${path}"></head>`,
  );
  html = html.replace(
    /https:\/\/(?:aksensi\.github\.io|akshayvijaykhanna\.pages\.dev)(?=\/assets\/)/g,
    origin,
  );
  if (process.env.INDEX_SITE !== "true" && !html.includes('name="robots"'))
    html = html.replace(
      "</head>",
      '<meta name="robots" content="noindex,follow"></head>',
    );
  if (process.env.INDEX_SITE === "true")
    html = html.replace(
      /<meta\s+name="robots"\s+content="noindex,follow"\s*\/?>/g,
      "",
    );
  await writeFile(new URL(page, out), html);
}
await writeFile(
  new URL("sitemap.xml", out),
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/portfolio.html", "/outside.html", "/privacy.html", "/recommend.html"].map((path) => `<url><loc>${origin}${path}</loc></url>`).join("")}</urlset>`,
);
console.log("Static V2 build: " + fileURLToPath(out));
