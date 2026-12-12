import test from "node:test";
import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { signReviewToken } from "../worker/src/review.ts";
test("Cloudflare runtime: signed self-service decision publishes to the approved-only D1 feed", async () => {
  const origin = "https://portfolio.test",
    secret = "runtime-review-signing-secret-32-characters";
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      scriptPath: fileURLToPath(
        new URL("../.worker-build/index.js", import.meta.url),
      ),
      compatibilityDate: "2026-12-01",
      durableObjects: {
        QUOTA: { className: "QuotaCoordinator", useSQLite: true },
      },
      d1Databases: { RECOMMENDATIONS_DB: "review-test-database" },
      bindings: {
        AI_ENABLED: "false",
        ALLOWED_ORIGINS: origin,
        SESSION_SIGNING_SECRET: secret,
      },
    }),
  );
  try {
    const db = await mf.getD1Database("RECOMMENDATIONS_DB"),
      schema = await readFile("worker/recommendations.sql", "utf8");
    await db.batch(
      schema
        .split(/;\s*(?=CREATE|$)/)
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => db.prepare(x)),
    );
    await db
      .prepare(
        "INSERT INTO recommendations(id,name,role,company,recommendation,created_at,ip_hash,token_hash) VALUES(?,?,?,?,?,?,?,?)",
      )
      .bind(
        "runtime-review",
        "Example runtime author",
        "Test-only role",
        "Example Company",
        "Fictional test content confined to Miniflare.",
        Date.now(),
        "private-ip",
        "private-challenge",
      )
      .run();
    const token = await signReviewToken(secret, "runtime-review");
    const review = (decision) =>
      mf.dispatchFetch(origin + "/api/recommendation-review", {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ token, decision }),
      });
    const feed = async () =>
      await (
        await mf.dispatchFetch(origin + "/api/public-recommendations")
      ).json();
    assert.deepEqual((await feed()).items, []);
    assert.equal((await review("preview")).status, 200);
    assert.deepEqual((await feed()).items, []);
    assert.equal((await review("approve")).status, 200);
    const body = await feed();
    assert.equal(body.items.length, 1);
    assert.equal(body.items[0].name, "Example runtime author");
    assert.equal(body.items[0].organization, "Example Company");
    assert(!JSON.stringify(body).includes("private-ip"));
    assert.equal((await review("reject")).status, 409);
    assert.equal((await feed()).items.length, 1);
  } finally {
    await mf.dispose();
  }
});
