import "./build.mjs";
import { readdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const files = (await readdir("tests"))
  .filter((name) => name.endsWith(".test.mjs"))
  .map((name) => "tests/" + name);
const result = spawnSync(
  process.execPath,
  [
    "--test",
    "--experimental-test-coverage",
    "--test-coverage-lines=95",
    "--test-coverage-branches=85",
    "--test-coverage-functions=95",
    "--test-coverage-include=worker/src/**",
    "--test-coverage-include=shared/core.js",
    "--test-coverage-include=testimonials/core.js",
    "--test-coverage-include=functions/**",
    "--test-reporter=spec",
    ...files,
  ],
  { stdio: "inherit" },
);
process.exit(result.status ?? 1);
