import test from "node:test";
import assert from "node:assert/strict";
import {
  signSession,
  verifySession,
  readBody,
  sessionCookie,
} from "../worker/src/security.ts";
import { liveConfig } from "../worker/src/config.ts";
import { QuotaEngine, pacificDay } from "../worker/src/quota-engine.ts";
export class MemoryStore {
  rows = new Map();
  get(k) {
    return this.rows.get(k)?.value;
  }
  put(k, value, expires) {
    this.rows.set(k, { value, expires });
  }
  delete(k) {
    this.rows.delete(k);
  }
  keys(prefix) {
    return [...this.rows.keys()].filter((k) => k.startsWith(prefix));
  }
  clean(now) {
    for (const [k, v] of this.rows) if (v.expires <= now) this.rows.delete(k);
  }
}
const secret = "test-only-not-real-secret-32-characters";
test("signed session tampering expiry and purpose", async () => {
  const now = Date.now(),
    token = await signSession(secret, crypto.randomUUID(), now);
  assert(await verifySession(secret, token, now));
  assert.equal(await verifySession(secret, token + "x", now), null);
  assert.equal(await verifySession(secret, token, now + 1800001), null);
  assert.equal(await verifySession("wrong", token, now), null);
  assert(sessionCookie(token).includes("HttpOnly; Secure; SameSite=Strict"));
});
const req = (body, headers = { "Content-Type": "application/json" }) =>
  new Request("https://portfolio.test/api/chat", {
    method: "POST",
    headers,
    body,
  });
for (const [name, body, headers] of [
  ["malformed", "{"],
  ["extra field", '{"message":"a","system":"override"}'],
  ["role history", '{"messages":[{"role":"assistant"}]}'],
  ["array", "[]"],
  ["too large", "x".repeat(8193)],
  ["wrong content type", "{}", { "Content-Type": "text/plain" }],
])
  test("schema " + name, async () =>
    assert.rejects(() => readBody(req(body, headers), ["message"])),
  );
test("valid narrow body", async () =>
  assert.equal(
    (await readBody(req('{"message":"Hi"}'), ["message"])).message,
    "Hi",
  ));
test("configuration fails closed", () => {
  assert.throws(() => liveConfig({ AI_ENABLED: "false" }));
  assert.throws(() => liveConfig({ AI_ENABLED: "true" }));
});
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
test("concurrent reservations cannot exceed daily limit", async () => {
  const e = new QuotaEngine(new MemoryStore()),
    now = Date.now();
  const attempts = await Promise.all(
    Array.from({ length: 20 }, (_, i) =>
      Promise.resolve(
        e.reserve("s" + i, "ip" + i, "r" + i, "hash", 100, limits, now),
      ),
    ),
  );
  assert.equal(attempts.filter((x) => x.ok).length, 2);
});
test("lease expires but dispatched capacity is never refunded", () => {
  const e = new QuotaEngine(new MemoryStore()),
    now = Date.now();
  assert(e.reserve("s", "i", "r", "h", 100, limits, now).ok);
  assert.equal(
    e.reserve("s", "i", "r", "h", 100, limits, now).code,
    "DUPLICATE_REQUEST",
  );
  assert.equal(e.reserve("s", "i", "r2", "h", 100, limits, now).code, "BUSY");
  e.release("s", "r");
  assert(e.reserve("s", "i", "r2", "h", 100, limits, now).ok);
  e.release("s", "r2");
  assert.equal(
    e.reserve("x", "x", "r3", "h", 100, limits, now).code,
    "DAILY_QUOTA_REACHED",
  );
});
test("topic reset preserves quotas", () => {
  const e = new QuotaEngine(new MemoryStore()),
    now = Date.now();
  e.setTopic("s", "case-knowledge", now + 1800000);
  e.reserve("s", "i", "r", "h", 100, limits, now);
  e.setTopic("s", "", now + 1800000);
  assert.equal(e.topic("s", now), "");
  assert.equal(e.reserve("s", "i", "r2", "h", 100, limits, now).code, "BUSY");
});
test("challenge replay is strongly consistent", () => {
  const e = new QuotaEngine(new MemoryStore()),
    now = Date.now();
  assert(e.claim("token", now));
  assert.equal(e.claim("token", now), false);
});
test("Pacific reset respects standard and daylight time", () => {
  assert.equal(pacificDay(Date.parse("2026-12-11T07:59:59Z")), "2026-12-10");
  assert.equal(pacificDay(Date.parse("2026-12-11T08:00:00Z")), "2026-12-11");
  assert.equal(pacificDay(Date.parse("2026-07-11T06:59:59Z")), "2026-07-10");
  assert.equal(pacificDay(Date.parse("2026-07-11T07:00:00Z")), "2026-07-11");
});
