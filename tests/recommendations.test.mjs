import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { handle } from "../worker/src/app.ts";
import { signReviewToken } from "../worker/src/review.ts";
import { validateRecommendation } from "../worker/src/recommendations.ts";
const schema = await readFile("worker/recommendations.sql", "utf8");
const valid = {
  name: "Example Colleague",
  role: "Engineering Manager",
  company: "Example Company",
  recommendation:
    "A fictional recommendation used only in an isolated test database.",
  linkedin: "",
  website: "",
  turnstileToken: "unit-test-token",
};
for (const field of ["name", "role", "company", "recommendation"])
  for (const value of ["", null, 123, " "])
    test("Required " + field + " rejects " + JSON.stringify(value), () =>
      assert.throws(() => validateRecommendation({ ...valid, [field]: value })),
    );
for (const linkedin of [
  "https://evil.example/in/name",
  "javascript:alert(1)",
  "https://linkedin.com.evil.example/in/name",
  "https://user:password@www.linkedin.com/in/name",
  "https://www.linkedin.com/company/name",
  "http://www.linkedin.com/in/name",
])
  test("Unsafe LinkedIn rejected: " + linkedin, () =>
    assert.throws(() => validateRecommendation({ ...valid, linkedin })),
  );
test("Optional LinkedIn and genuine profile URLs normalize", () => {
  assert.equal(validateRecommendation(valid).linkedin, "");
  assert.equal(
    validateRecommendation({
      ...valid,
      linkedin: "https://www.linkedin.com/in/example/?trk=tracking#section",
    }).linkedin,
    "https://www.linkedin.com/in/example/",
  );
});
function setup() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(schema);
  const db = {
    prepare(query) {
      return {
        query,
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
        async run() {
          return {
            meta: {
              changes: Number(sql.prepare(query).run(...this.values).changes),
            },
          };
        },
      };
    },
    async batch(statements) {
      sql.exec("BEGIN");
      try {
        const results = statements.map((s) => ({
          meta: {
            changes: Number(sql.prepare(s.query).run(...s.values).changes),
          },
        }));
        sql.exec("COMMIT");
        return results;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
  };
  const env = {
    SESSION_SIGNING_SECRET: "test-review-signing-secret-32-characters",
    AI_ENABLED: "false",
    QUOTA: { getByName: () => ({ cheap: async () => ({ ok: true }) }) },
    ALLOWED_ORIGINS: "https://portfolio.test",
    RECOMMENDATIONS_DB: db,
    TURNSTILE_SECRET_KEY: "test-secret",
    IP_HASH_SECRET: "test-hash-secret",
    TURNSTILE_HOSTNAMES: "portfolio.test",
  };
  let calls = 0;
  const verification = {
    success: true,
    action: "portfolio-recommendation",
    hostname: "portfolio.test",
    challenge_ts: new Date().toISOString(),
  };
  const send = async () => {
    calls++;
    return Response.json(verification);
  };
  return {
    sql,
    env,
    verification,
    send,
    get calls() {
      return calls;
    },
  };
}
function request(
  t,
  body = valid,
  { origin = "https://portfolio.test", method = "POST", ip = "192.0.2.2" } = {},
) {
  return handle(
    new Request("https://portfolio.test/api/recommendations", {
      method,
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        "X-Portfolio-IP": ip,
      },
      ...(method === "GET" ? {} : { body: JSON.stringify(body) }),
    }),
    t.env,
    {
      fetch: t.send,
      provider: {
        generate() {
          throw Error("Gemini must never run");
        },
      },
    },
  );
}
test("Submission succeeds with AI disabled, no chat cookie and no region; remains private and pending", async () => {
  const t = setup();
  try {
    const r = await request(t);
    assert.equal(r.status, 201);
    assert.equal((await r.json()).status, "received");
    const row = t.sql.prepare("SELECT * FROM recommendations").get();
    assert.equal(row.status, "pending");
    assert.equal(row.name, valid.name);
    assert.equal(row.company, valid.company);
    assert.notEqual(row.ip_hash, "192.0.2.2");
    assert.notEqual(row.token_hash, valid.turnstileToken);
    assert.equal(t.calls, 1);
  } finally {
    t.sql.close();
  }
});
test("Cross-origin requests and public reads are denied", async () => {
  const t = setup();
  try {
    assert.equal(
      (await request(t, valid, { origin: "https://evil.example" })).status,
      403,
    );
    assert.equal((await request(t, valid, { method: "GET" })).status, 405);
    assert.equal(t.calls, 0);
    assert.equal(
      t.sql.prepare("SELECT COUNT(*) AS n FROM recommendations").get().n,
      0,
    );
  } finally {
    t.sql.close();
  }
});
for (const change of [
  { success: false },
  { hostname: "evil.example" },
  { action: "portfolio-chat" },
  { challenge_ts: "invalid" },
  { challenge_ts: new Date(Date.now() - 600000).toISOString() },
])
  test(
    "Failed or mismatched verification never stores a recommendation " +
      JSON.stringify(change),
    async () => {
      const t = setup();
      Object.assign(t.verification, change);
      try {
        assert.equal((await request(t)).status, 403);
        assert.equal(
          t.sql.prepare("SELECT COUNT(*) AS n FROM recommendations").get().n,
          0,
        );
      } finally {
        t.sql.close();
      }
    },
  );
test("Atomic storage prevents replay and enforces a separate recommendation quota", async () => {
  const t = setup();
  try {
    assert.equal((await request(t)).status, 201);
    assert.equal((await request(t)).status, 429);
    for (let i = 1; i < 3; i++)
      assert.equal(
        (await request(t, { ...valid, turnstileToken: "another-token-" + i }))
          .status,
        201,
      );
    assert.equal(
      (await request(t, { ...valid, turnstileToken: "another-token-3" }))
        .status,
      429,
    );
    assert.equal(
      t.sql.prepare("SELECT COUNT(*) AS n FROM recommendations").get().n,
      3,
    );
  } finally {
    t.sql.close();
  }
});
test("Honeypots, unexpected fields and overlong bodies never reach verification", async () => {
  const t = setup();
  try {
    for (const body of [
      { ...valid, website: "spam" },
      { ...valid, approved: true },
      { ...valid, recommendation: "x".repeat(20001) },
    ])
      assert((await request(t, body)).status >= 400);
    assert.equal(t.calls, 0);
  } finally {
    t.sql.close();
  }
});
test("Storage failure never returns a false success or private error", async () => {
  const t = setup();
  t.env.RECOMMENDATIONS_DB.batch = async () => {
    throw Error("private database details");
  };
  try {
    const r = await request(t);
    assert.equal(r.status, 503);
    assert(!(await r.text()).includes("private database details"));
  } finally {
    t.sql.close();
  }
});

test("Built form requires name, role and recommendation, with LinkedIn optional and correct navigation order", async () => {
  const html = await readFile("dist/testimonials.html", "utf8");
  for (const id of ["rec-name", "rec-role", "rec-company", "rec-text"]) {
    const tag = [...html.matchAll(/<(?:input|textarea)\b[^>]*>/g)]
      .map((match) => match[0])
      .find((value) => value.includes('id="' + id + '"'));
    assert(tag, id + " is missing");
    assert(/\brequired(?:\s|>|=)/.test(tag), id + " must be required");
  }
  const linkedin = [...html.matchAll(/<input\b[^>]*>/g)]
    .map((match) => match[0])
    .find((value) => value.includes('id="rec-linkedin"'));
  assert(linkedin);
  assert(!/\brequired(?:\s|>|=)/.test(linkedin));
  assert(html.includes('placeholder="Type a few lines..."'));
  for (const page of [
    "index.html",
    "portfolio.html",
    "outside.html",
    "privacy.html",
    "testimonials.html",
  ]) {
    const text = await readFile("dist/" + page, "utf8");
    const nav = text.match(
      /<nav aria-label="Main navigation">([\s\S]*?)<\/nav>/,
    )[1];
    assert(nav.indexOf("/portfolio.html") < nav.indexOf("/outside.html"));
    assert(nav.indexOf("/outside.html") < nav.indexOf("/testimonials.html"));
  }
});

test("Email delivery failure does not lose a submitted recommendation or report failure", async () => {
  const t = setup();
  t.env.NOTIFICATION_FROM = "notifications@example.test";
  t.env.NOTIFICATION_TO = "owner@example.test";
  t.env.RECOMMENDATION_EMAIL = {
    send: async () => {
      throw Error("Temporary email outage");
    },
  };
  try {
    const r = await request(t);
    assert.equal(r.status, 201);
    assert.equal(
      t.sql.prepare("SELECT COUNT(*) AS n FROM recommendations").get().n,
      1,
    );
    const job = t.sql.prepare("SELECT * FROM recommendation_email").get();
    assert.equal(job.state, "pending");
    assert.equal(job.attempts, 1);
    assert.equal(job.last_code, "DELIVERY_FAILED");
  } finally {
    t.sql.close();
  }
});

for (const company of [
  "x".repeat(141),
  "Example\nCompany",
  "Example\rCompany",
  "Example\u0000Company",
])
  test(
    "Invalid company rejected before storage: " + JSON.stringify(company),
    () => {
      assert.throws(() => validateRecommendation({ ...valid, company }));
    },
  );
test("Company is trimmed and one-character company names are supported", () => {
  assert.equal(
    validateRecommendation({ ...valid, company: " X " }).company,
    "X",
  );
});
test("Additive company migration preserves legacy rows and enforces new company values", async () => {
  const sql = new DatabaseSync(":memory:");
  try {
    const legacy = schema
      .slice(0, schema.indexOf("CREATE TRIGGER"))
      .replace(/ company TEXT[^\n]*\n/, "");
    sql.exec(legacy);
    sql
      .prepare(
        "INSERT INTO recommendations(id,name,role,recommendation,created_at,ip_hash,token_hash) VALUES(?,?,?,?,?,?,?)",
      )
      .run(
        "legacy",
        "Earlier author",
        "Earlier role",
        "Earlier recommendation remains unchanged.",
        Date.now(),
        "private-ip",
        "private-token",
      );
    sql.exec(await readFile("worker/migrate-company.sql", "utf8"));
    const row = sql
      .prepare(
        "SELECT name,company,status FROM recommendations WHERE id='legacy'",
      )
      .get();
    assert.equal(row.name, "Earlier author");
    assert.equal(row.company, "");
    assert.equal(row.status, "pending");
    sql
      .prepare("UPDATE recommendations SET status='approved' WHERE id='legacy'")
      .run();
    assert.throws(
      () =>
        sql
          .prepare(
            "INSERT INTO recommendations(id,name,role,recommendation,created_at,ip_hash,token_hash) VALUES(?,?,?,?,?,?,?)",
          )
          .run(
            "missing-company",
            "Example",
            "Role",
            "Test",
            Date.now(),
            "ip",
            "new-token",
          ),
      /Company is required/,
    );
    sql
      .prepare(
        "UPDATE recommendations SET company='Example Company' WHERE id='legacy'",
      )
      .run();
    assert.throws(
      () =>
        sql
          .prepare("UPDATE recommendations SET company=' ' WHERE id='legacy'")
          .run(),
      /Company is required/,
    );
  } finally {
    sql.close();
  }
});

test("Attempt limiter runs before database reads and external verification", async () => {
  const t = setup();
  try {
    t.env.QUOTA = { getByName: () => ({ cheap: async () => ({ ok: false }) }) };
    t.env.RECOMMENDATIONS_DB.prepare = () => {
      throw Error("Must not reach D1");
    };
    const response = await request(t);
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "60");
    assert.equal(
      (await response.json()).error.code,
      "RECOMMENDATION_RATE_LIMIT",
    );
    assert.equal(t.calls, 0);
  } finally {
    t.sql.close();
  }
});
test("Attempt limiter failure closes submission without leaking internal details", async () => {
  const t = setup();
  try {
    t.env.QUOTA = {
      getByName: () => ({
        cheap: async () => {
          throw Error("private limiter detail");
        },
      }),
    };
    const r = await request(t);
    assert.equal(r.status, 503);
    assert(!(await r.text()).includes("private limiter detail"));
    assert.equal(t.calls, 0);
  } finally {
    t.sql.close();
  }
});
for (const payload of [
  "Robert'); DROP TABLE recommendations;--",
  "' OR 1=1 --",
  "<img src=x onerror=alert(1)>",
  "</div><script>alert(1)</script>",
  "<svg onload=alert(1)>",
])
  test(
    "Stored attack string stays data through submission, email and approval: " +
      payload,
    async () => {
      const t = setup(),
        messages = [];
      t.env.NOTIFICATION_FROM = "notifications@example.test";
      t.env.NOTIFICATION_TO = "owner@example.test";
      t.env.RECOMMENDATION_EMAIL = {
        send: async (message) => messages.push(message),
      };
      try {
        const data = {
          ...valid,
          name: payload,
          company: payload,
          recommendation: "An isolated security test: " + payload,
        };
        assert.equal((await request(t, data)).status, 201);
        const row = t.sql.prepare("SELECT * FROM recommendations").get();
        assert.equal(row.name, payload);
        assert.equal(row.company, payload);
        assert.equal(row.recommendation, data.recommendation);
        assert.equal(row.status, "pending");
        assert.equal(
          t.sql.prepare("SELECT COUNT(*) AS n FROM recommendations").get().n,
          1,
        );
        assert.equal(messages.length, 1);
        if (payload.includes("<")) {
          assert(!messages[0].html.includes(payload));
          assert(messages[0].html.includes("&lt;"));
        }
        const token = await signReviewToken(
          t.env.SESSION_SIGNING_SECRET,
          row.id,
        );
        const approved = await handle(
          new Request("https://portfolio.test/api/recommendation-review", {
            method: "POST",
            headers: {
              Origin: "https://portfolio.test",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ token, decision: "approve" }),
          }),
          t.env,
        );
        assert.equal(approved.status, 200);
        const feed = await handle(
          new Request("https://portfolio.test/api/public-recommendations"),
          t.env,
        );
        const publicData = await feed.json();
        assert.equal(publicData.items[0].organization, payload);
        assert.equal(publicData.items[0].recommendation, data.recommendation);
        assert(!JSON.stringify(publicData).includes(row.ip_hash));
        assert(!JSON.stringify(publicData).includes(row.token_hash));
      } finally {
        t.sql.close();
      }
    },
  );
