import test from "node:test";
import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { signReviewToken } from "../worker/src/review.ts";
test("End-to-end HTTP/Worker/D1: attack strings, private pending state, owner approval, replay and pre-verification throttle", async () => {
  const origin = "https://portfolio.test",
    secret = "security-e2e-signing-secret-32-characters";
  let verificationCalls = 0;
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
      d1Databases: { RECOMMENDATIONS_DB: "security-e2e-isolated-db" },
      bindings: {
        AI_ENABLED: "false",
        ALLOWED_ORIGINS: origin,
        SESSION_SIGNING_SECRET: secret,
        IP_HASH_SECRET: "isolated-ip-hash-secret-32-characters",
        TURNSTILE_SECRET_KEY: "isolated-turnstile-secret",
        TURNSTILE_HOSTNAMES: "portfolio.test",
      },
      outboundService: async (request) => {
        assert.equal(
          request.url,
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        );
        verificationCalls++;
        const body = await request.json();
        return Response.json({
          success: body.response === "isolated-valid-token",
          hostname: "portfolio.test",
          action: "portfolio-recommendation",
          challenge_ts: new Date().toISOString(),
        });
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
    const data = {
      name: "Robert'); DROP TABLE recommendations;--",
      role: "Engineer",
      company: "Example <svg onload=alert(1)>",
      recommendation: "Isolated test: <img src=x onerror=alert(1)>",
      linkedin: "",
      website: "",
      turnstileToken: "isolated-valid-token",
    };
    const post = (path, body, requestOrigin = origin) =>
      mf.dispatchFetch(origin + path, {
        method: "POST",
        headers: {
          Origin: requestOrigin,
          "Content-Type": "application/json",
          "X-Portfolio-IP": "192.0.2.12",
        },
        body: JSON.stringify(body),
      });
    const feed = async () =>
      await (
        await mf.dispatchFetch(origin + "/api/public-recommendations")
      ).json();
    assert.equal(
      (await post("/api/recommendations", data, "https://evil.example")).status,
      403,
    );
    assert.equal((await post("/api/recommendations", data)).status, 201);
    const row = await db.prepare("SELECT * FROM recommendations").first();
    assert.equal(row.name, data.name);
    assert.equal(row.company, data.company);
    assert.equal(row.status, "pending");
    assert.deepEqual((await feed()).items, []);
    const token = await signReviewToken(secret, row.id);
    assert.equal(
      (
        await post("/api/recommendation-review", {
          token: token + "x",
          decision: "approve",
        })
      ).status,
      403,
    );
    assert.equal(
      (await post("/api/recommendation-review", { token, decision: "preview" }))
        .status,
      200,
    );
    assert.deepEqual((await feed()).items, []);
    assert.equal(
      (await post("/api/recommendation-review", { token, decision: "approve" }))
        .status,
      200,
    );
    const published = await feed();
    assert.equal(published.items.length, 1);
    assert.equal(published.items[0].organization, data.company);
    assert(!JSON.stringify(published).includes(row.ip_hash));
    assert(!JSON.stringify(published).includes(row.token_hash));
    assert.equal(
      (await post("/api/recommendation-review", { token, decision: "reject" }))
        .status,
      409,
    );
    assert.equal((await post("/api/recommendations", data)).status, 429);
    for (let i = 0; i < 8; i++)
      assert.equal(
        (
          await post("/api/recommendations", {
            ...data,
            turnstileToken: "invalid-" + i,
          })
        ).status,
        403,
      );
    const before = verificationCalls;
    assert.equal(
      (
        await post("/api/recommendations", {
          ...data,
          turnstileToken: "invalid-over-limit",
        })
      ).status,
      429,
    );
    assert.equal(verificationCalls, before);
    assert.equal(
      (await db.prepare("SELECT COUNT(*) AS n FROM recommendations").first()).n,
      1,
    );
  } finally {
    await mf.dispose();
  }
});
