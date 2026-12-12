import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const files = [];
for (const dir of [
  "chat",
  "shared",
  "testimonials",
  "recommend",
  "scripts",
  "tests",
  "tests-runtime",
])
  for (const name of await readdir(dir))
    if (/\.(js|mjs)$/.test(name)) files.push(dir + "/" + name);
files.push("app.js", "outside.js", "content.js");
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    process.exit(1);
  }
}
console.log(
  `Syntax checked ${files.length} JavaScript modules; backend types are checked separately.`,
);
