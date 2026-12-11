import { cp, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import "./knowledge.mjs";
const root = new URL("../", import.meta.url),
  out = new URL("dist/", root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const name of [
  "index.html",
  "portfolio.html",
  "privacy.html",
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
  "_headers",
  "_redirects",
  "robots.txt",
])
  await cp(new URL(name, root), new URL(name, out), { recursive: true });
await cp(
  new URL("knowledge/bundle.json", root),
  new URL("chat/knowledge.json", out),
);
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
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/portfolio.html", "/outside.html", "/privacy.html"].map((path) => `<url><loc>${origin}${path}</loc></url>`).join("")}</urlset>`,
);
console.log("Static V2 build: " + fileURLToPath(out));
