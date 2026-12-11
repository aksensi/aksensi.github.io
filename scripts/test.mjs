import "./build.mjs";
import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const files = (await readdir("tests"))
  .filter((name) => name.endsWith(".test.mjs"))
  .map((name) => "tests/" + name);
const result = spawnSync(
  process.execPath,
  ["--test", "--test-reporter=dot", ...files],
  { stdio: "inherit" },
);
process.exit(result.status ?? 1);
