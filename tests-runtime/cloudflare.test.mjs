import test from "node:test";
import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { fileURLToPath } from "node:url";
test("Cloudflare runtime: health, SQLite RPC, atomic concurrency, replay and topic storage", async () => {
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
      bindings: { AI_ENABLED: "false" },
    }),
  );
  try {
    const health = await mf.dispatchFetch("https://portfolio.test/api/health");
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "ok" });
    const ns = await mf.getDurableObjectNamespace("QUOTA"),
      stub = ns.get(ns.idFromName("portfolio-global-v1")),
      now = Date.now();
    const limits = {
      daily: 2,
      rpm: 2,
      tpm: 10000,
      tokensDaily: 20000,
      sessionDaily: 5,
      ipDaily: 15,
      ipMinute: 3,
      globalConcurrent: 2,
      sessionConcurrent: 1,
      leaseMs: 30000,
    };
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        stub.reserve("s" + i, "ip" + i, "r" + i, "hash", 100, limits, now),
      ),
    );
    assert.equal(results.filter((x) => x.ok).length, 2);
    assert.equal(
      (await stub.reserve("s0", "ip0", "r0", "hash", 100, limits, now)).code,
      "DUPLICATE_REQUEST",
    );
    await stub.release("s0", "r0");
    await stub.release("s1", "r1");
    assert.equal(
      (await stub.reserve("x", "x", "r", "hash", 100, limits, now)).code,
      "DAILY_QUOTA_REACHED",
    );
    await stub.setTopic("session", "case-knowledge", now + 1800000);
    assert.equal(await stub.getTopic("session", now), "case-knowledge");
    assert(await stub.claim("challenge-token", now));
    assert.equal(await stub.claim("challenge-token", now), false);
  } finally {
    await mf.dispose();
  }
});
