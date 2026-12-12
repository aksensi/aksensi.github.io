import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { handle } from "../worker/src/app.ts";
import { signSession } from "../worker/src/security.ts";
import { signReviewToken, verifyReviewToken } from "../worker/src/review.ts";
import { notificationMessage } from "../worker/src/notifications.ts";
const schema = await readFile("worker/recommendations.sql", "utf8"),
  secret = "test-review-signing-secret-32-characters",
  origin = "https://portfolio.test";
function setup() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(schema);
  sql
    .prepare(
      "INSERT INTO recommendations(id,name,role,company,recommendation,linkedin,created_at,ip_hash,token_hash) VALUES(?,?,?,?,?,?,?,?,?)",
    )
    .run(
      "review-record",
      "Example colleague",
      "Example role",
      "Example Company",
      "Fictional text in an isolated test database.",
      "https://www.linkedin.com/in/example/",
      Date.now(),
      "private-ip-hash",
      "private-token-hash",
    );
  const db = {
    prepare(query) {
      return {
        values: [],
        bind(...values) {
          this.values = values;
          return this;
        },
        async first() {
          return sql.prepare(query).get(...this.values) || null;
        },
        async all() {
          return { results: sql.prepare(query).all(...this.values) };
        },
      };
    },
  };
  return {
    sql,
    env: {
      AI_ENABLED: "false",
      ALLOWED_ORIGINS: origin,
      SESSION_SIGNING_SECRET: secret,
      RECOMMENDATIONS_DB: db,
    },
  };
}
async function review(t, token, decision = "preview", requestOrigin = origin) {
  return handle(
    new Request(origin + "/api/recommendation-review", {
      method: "POST",
      headers: { Origin: requestOrigin, "Content-Type": "application/json" },
      body: JSON.stringify({ token, decision }),
    }),
    t.env,
  );
}
async function feed(t) {
  return handle(new Request(origin + "/api/public-recommendations"), t.env);
}
test("Review tokens are purpose-bound, tamper-resistant, expiring and do not accept chat credentials", async () => {
  const now = Date.now(),
    token = await signReviewToken(secret, "review-record", now);
  assert.equal(
    (await verifyReviewToken(secret, token, now)).id,
    "review-record",
  );
  assert.equal(
    await verifyReviewToken(secret, token, now + 7 * 86400000),
    null,
  );
  assert.equal(await verifyReviewToken(secret, token, now - 1), null);
  assert.equal(await verifyReviewToken(secret, token + "tampered", now), null);
  assert.equal(await verifyReviewToken("another-secret", token, now), null);
  assert.equal(
    await verifyReviewToken(
      secret,
      await signSession(secret, crypto.randomUUID()),
      now,
    ),
    null,
  );
  for (const invalid of ["", null, [], "x".repeat(1025)])
    assert.equal(await verifyReviewToken(secret, invalid, now), null);
});
test("Full self-service flow: preview is read-only and approval immediately makes only public fields available", async () => {
  const t = setup();
  try {
    const token = await signReviewToken(secret, "review-record");
    assert.deepEqual((await (await feed(t)).json()).items, []);
    const preview = await review(t, token);
    assert.equal(preview.status, 200);
    assert.equal((await preview.json()).recommendation.status, "pending");
    assert.equal(
      t.sql.prepare("SELECT status FROM recommendations").get().status,
      "pending",
    );
    const approve = await review(t, token, "approve");
    assert.equal(approve.status, 200);
    assert.equal((await approve.json()).status, "approved");
    const r = await feed(t),
      body = await r.json();
    assert.equal(r.headers.get("Cache-Control"), "no-store");
    assert.equal(body.items.length, 1);
    assert.equal(body.items[0].designation, "Example role");
    assert.equal(body.items[0].organization, "Example Company");
    assert(body.items[0].approved);
    assert(!body.items[0].mock);
    assert(!JSON.stringify(body).includes("private-ip-hash"));
    assert(!JSON.stringify(body).includes("private-token-hash"));
    assert(!JSON.stringify(body).includes("token="));
  } finally {
    t.sql.close();
  }
});
test("Reject keeps the recommendation private and a replay cannot reverse the decision", async () => {
  const t = setup();
  try {
    const token = await signReviewToken(secret, "review-record");
    assert.equal((await review(t, token, "reject")).status, 200);
    assert.deepEqual((await (await feed(t)).json()).items, []);
    assert.equal((await review(t, token, "approve")).status, 409);
    assert.equal(
      t.sql.prepare("SELECT status FROM recommendations").get().status,
      "rejected",
    );
  } finally {
    t.sql.close();
  }
});
test("Concurrent opposite decisions have exactly one winner", async () => {
  const t = setup();
  try {
    const token = await signReviewToken(secret, "review-record");
    const r = await Promise.all([
      review(t, token, "approve"),
      review(t, token, "reject"),
    ]);
    assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
  } finally {
    t.sql.close();
  }
});
test("Invalid, expired, cross-origin and missing-token decisions never publish", async () => {
  const t = setup();
  try {
    const token = await signReviewToken(secret, "review-record");
    for (const invalid of [
      "bad",
      null,
      await signReviewToken(secret, "review-record", Date.now() - 8 * 86400000),
    ])
      assert.equal((await review(t, invalid, "approve")).status, 403);
    assert.equal(
      (await review(t, token, "approve", "https://evil.example")).status,
      403,
    );
    assert.equal((await review(t, token, "publish-everything")).status, 400);
    assert.equal(
      t.sql.prepare("SELECT status FROM recommendations").get().status,
      "pending",
    );
  } finally {
    t.sql.close();
  }
});
test("Email scanners cannot publish by opening GET or HEAD URLs", async () => {
  const t = setup();
  try {
    for (const method of ["GET", "HEAD"])
      assert.equal(
        (
          await handle(
            new Request(origin + "/api/recommendation-review", {
              method,
              headers: { Origin: origin },
            }),
            t.env,
          )
        ).status,
        405,
      );
    assert.equal(
      t.sql.prepare("SELECT status FROM recommendations").get().status,
      "pending",
    );
  } finally {
    t.sql.close();
  }
});
test("Authenticated dashboard status changes also update the live public feed without a deployment", async () => {
  const t = setup();
  try {
    t.sql.prepare("UPDATE recommendations SET status='approved'").run();
    assert.equal((await (await feed(t)).json()).items.length, 1);
    t.sql.prepare("UPDATE recommendations SET status='rejected'").run();
    assert.equal((await (await feed(t)).json()).items.length, 0);
  } finally {
    t.sql.close();
  }
});
test("Email review links keep tokens in fragments and escape untrusted HTML", async () => {
  const m = await notificationMessage(
    {
      id: "review-record",
      name: "<img src=x onerror=alert(1)>",
      role: "Example role",
      company: "Example <Company>",
      recommendation: "Example & text",
      linkedin: "",
    },
    {
      SESSION_SIGNING_SECRET: secret,
      NOTIFICATION_FROM: "notifications@example.test",
      NOTIFICATION_TO: "owner@example.test",
    },
  );
  const link = m.text
    .split("\n")
    .find((line) => line.startsWith("https://akshayvijaykhanna.dev/review#"));
  const u = new URL(link);
  assert.equal(u.search, "");
  const token = new URLSearchParams(u.hash.slice(1)).get("token");
  assert.equal((await verifyReviewToken(secret, token)).id, "review-record");
  assert(!m.html.includes("<img src=x"));
  assert(m.html.includes("&lt;img"));
  assert(m.html.includes("Review recommendation"));
});
test("Private review page strips the token from browser history and never performs a GET approval", async () => {
  const html = await readFile("review.html", "utf8"),
    script = await readFile("recommend/review.js", "utf8");
  assert(html.includes("noindex,nofollow"));
  assert(script.includes("history.replaceState"));
  assert(script.includes('method:"POST"') || script.includes('method: "POST"'));
  assert(script.includes("textContent"));
  assert(!script.includes("localStorage"));
  assert(!script.includes("innerHTML"));
});
