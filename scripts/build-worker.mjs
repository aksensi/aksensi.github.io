import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
const result = spawnSync(
  process.execPath,
  [
    fileURLToPath(new URL("node_modules/wrangler/bin/wrangler.js", root)),
    "deploy",
    "--dry-run",
    "--config",
    fileURLToPath(new URL("worker/wrangler.jsonc", root)),
    "--outdir",
    fileURLToPath(new URL(".worker-build/", root)),
  ],
  { stdio: "inherit" },
);
process.exit(result.status ?? 1);
