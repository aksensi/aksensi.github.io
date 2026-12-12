import assert from "node:assert/strict";
import { readFile, access, readdir } from "node:fs/promises";
import vm from "node:vm";
import "./knowledge.mjs";
const root = new URL("../", import.meta.url),
  load = async (p) => readFile(new URL(p, root), "utf8");
const content = { window: {} };
vm.createContext(content);
vm.runInContext(await load("content.js"), content);
const data = content.window.portfolioContent;
for (const page of [
  "index.html",
  "portfolio.html",
  "outside.html",
  "privacy.html",
  "testimonials.html",
  "review.html",
  "404.html",
]) {
  const html = await load(page),
    ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, page + " duplicate ids");
  for (const [, u] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|data:)/.test(u)) continue;
    const [path, hash] = u.split("#");
    if (!path && hash) {
      assert(ids.includes(hash), page + " missing anchor " + u);
      continue;
    }
    if (path === "/" || path === "./") continue;
    const clean = path.replace(/^\//, "").split("?")[0];
    await access(new URL(clean, root));
  }
  if (page !== "404.html")
    assert(
      />\s*AIM Chat\s*<\/a\s*>/.test(html) &&
        />\s*Portfolio\s*<\/a\s*>/.test(html) &&
        />\s*Out of office\s*<\/a\s*>/.test(html),
      page + " missing nav",
    );
  assert(
    !/engineering excellence|LOTS|\bGPA\b|\bH1B\b|\.pdf["<]/i.test(html),
    "excluded content",
  );
}
const portfolio = await load("portfolio.html");
assert(portfolio.includes('id="about"'));
assert.equal(data.projects.length, 22);
assert.equal(data.skills.length, 9);
assert.equal(data.publications.length, 4);
for (const key of Object.keys(data.cases))
  assert(portfolio.includes(`data-case="${key}"`), "unreachable case");
const bundle = JSON.parse(await load("knowledge/bundle.json"));
assert.equal(bundle.faq.length, 23);
assert(bundle.records.every((r) => r.approved && r.visibility === "public"));
assert.equal(bundle.checksum.length, 64);
for (const source of Object.values(bundle.sources)) {
  assert(/^\/[^/]/.test(source.url));
  const [path, hash] = source.url.split("#");
  await access(new URL(path.slice(1), root));
  if (hash && !hash.startsWith("project-"))
    assert(
      (await load(path.slice(1))).includes(`id="${hash}"`),
      "unresolved source",
    );
  if (hash?.startsWith("project-"))
    assert(data.projects.some((p) => "project-" + p.id === hash));
}
for (const file of ["app.js", "outside.js", "content.js"])
  new vm.Script(await load(file));
const build = await load("scripts/build.mjs");
assert(!build.includes("'worker'"));
const workerConfig = JSON.parse(await load("worker/wrangler.jsonc"));
const pagesConfig = JSON.parse(await load("wrangler.jsonc"));
assert(["true", "false"].includes(workerConfig.vars.AI_ENABLED));
assert.equal(workerConfig.workers_dev, false);
assert.equal(workerConfig.preview_urls, false);
assert.equal(pagesConfig.env.preview.vars.PUBLIC_LIVE_AI, "false");
assert.deepEqual(pagesConfig.env.preview.services, []);
if (workerConfig.vars.AI_ENABLED === "true") {
  assert(workerConfig.vars.GEMINI_MODEL);
  for (const [budget, quota] of [
    ["GLOBAL_DAILY_REQUEST_BUDGET", "GEMINI_VERIFIED_DAILY_QUOTA"],
    ["GLOBAL_REQUESTS_PER_MINUTE", "GEMINI_VERIFIED_RPM"],
    ["GLOBAL_TOKENS_PER_MINUTE", "GEMINI_VERIFIED_TPM"],
  ]) {
    assert(Number(workerConfig.vars[budget]) > 0);
    assert(
      Number(workerConfig.vars[budget]) <=
        Math.floor(Number(workerConfig.vars[quota]) * 0.8),
    );
  }
}
console.log(
  "Passed static routes, nav, source registry, 22 projects, 3 case studies, exclusion and knowledge checks.",
);
