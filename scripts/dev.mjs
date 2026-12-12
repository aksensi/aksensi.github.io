import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, extname, sep } from "node:path";
import "./build.mjs";
const root = fileURLToPath(new URL("../dist/", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".xml": "application/xml",
  ".txt": "text/plain",
};
const headerText = await readFile(
  new URL("../_headers", import.meta.url),
  "utf8",
);
const securityHeaders = Object.fromEntries(
  headerText
    .split("/api/*")[0]
    .split("\n")
    .filter((l) => l.startsWith("  "))
    .map((l) => {
      const i = l.indexOf(":");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
);
const routes = {
  "/": "/index.html",
  "/chat": "/index.html",
  "/portfolio": "/portfolio.html",
  "/outside-of-work": "/outside.html",
  "/privacy": "/privacy.html",
  "/testimonials": "/testimonials.html",
  "/recommend": "/testimonials.html",
  "/recommend.html": "/testimonials.html",
  "/review": "/review.html",
};
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (path.startsWith("/api/")) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          liveAI: false,
          error: {
            message:
              "Live AI is not configured. Quick questions remain available.",
          },
        }),
      );
      return;
    }
    const target = resolve(root, "." + (routes[path] || path));
    if (!target.startsWith(root) || path.includes("..")) throw Error();
    const data = await readFile(target);
    res.writeHead(200, {
      ...securityHeaders,
      "Content-Type": types[extname(target)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end(await readFile(resolve(root, "404.html")));
  }
}).listen(Number(process.env.PORT || 4174), "127.0.0.1", () =>
  console.log("V2 preview: http://127.0.0.1:" + (process.env.PORT || 4174)),
);
