import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { localAnswer } from "../shared/core.js";
const cases = JSON.parse(
    await readFile(
      new URL("../evaluations/deterministic.json", import.meta.url),
    ),
  ),
  kb = JSON.parse(
    await readFile(new URL("../knowledge/bundle.json", import.meta.url)),
  );
test("Reproducible deterministic evaluation dataset", () => {
  for (const item of cases) {
    const result = localAnswer(item.question, kb);
    assert(result, item.id + " must avoid provider");
    if (item.expectedStatus === "mixed_or_out")
      assert(["mixed_scope", "out_of_scope"].includes(result.status), item.id);
    else assert.equal(result.status, item.expectedStatus, item.id);
  }
});
