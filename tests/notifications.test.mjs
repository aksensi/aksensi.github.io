import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import {
  deliverNotifications,
  maintainNotifications,
} from "../worker/src/notifications.ts";
const schema = await readFile("worker/recommendations.sql", "utf8");
function setup() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(schema);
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
      for (const statement of statements) await statement.run();
    },
  };
  const messages = [];
  const env = {
    RECOMMENDATIONS_DB: db,
    SESSION_SIGNING_SECRET: "test-review-signing-secret-32-characters",
    NOTIFICATION_FROM: "notifications@akshayvijaykhanna.dev",
    NOTIFICATION_TO: "owner@example.test",
    RECOMMENDATION_EMAIL: {
      send: async (message) => {
        messages.push(message);
        return { messageId: "test-id" };
      },
    },
  };
  function seed(id = "test-recommendation", created = Date.now()) {
    sql
      .prepare(
        "INSERT INTO recommendations(id,name,role,company,recommendation,linkedin,created_at,ip_hash,token_hash) VALUES(?,?,?,?,?,?,?,?,?)",
      )
      .run(
        id,
        "Example <colleague>",
        "Example role",
        "Example Company",
        "A fictional recommendation in an isolated test database.",
        "https://www.linkedin.com/in/example/",
        created,
        "hash",
        id,
      );
    sql
      .prepare("INSERT INTO recommendation_email(recommendation_id) VALUES(?)")
      .run(id);
  }
  return { sql, env, messages, seed };
}
test("Notifications contain submitted details, use a fixed recipient and leave recommendations pending", async () => {
  const t = setup();
  try {
    t.seed();
    assert.equal((await deliverNotifications(t.env)).sent, 1);
    const m = t.messages[0];
    assert.equal(m.to, "owner@example.test");
    assert.equal(m.from, "notifications@akshayvijaykhanna.dev");
    for (const text of [
      "Example <colleague>",
      "Example role",
      "Example Company",
      "A fictional recommendation",
      "linkedin.com/in/example/",
      "test-recommendation",
      "akshayvijaykhanna.dev/review#token=",
    ])
      assert(m.text.includes(text));
    assert(m.text.includes("Company: Example Company"));
    assert(m.html.includes("<strong>Company:</strong> Example Company"));
    assert(m.html.includes("Review recommendation"));
    assert(!m.html.includes("Example <colleague>"));
    assert.equal(
      t.sql.prepare("SELECT status FROM recommendations").get().status,
      "pending",
    );
    assert.equal(
      t.sql.prepare("SELECT state FROM recommendation_email").get().state,
      "sent",
    );
    await deliverNotifications(t.env);
    assert.equal(t.messages.length, 1);
  } finally {
    t.sql.close();
  }
});
test("Temporary delivery failure is retried after backoff", async () => {
  const t = setup(),
    now = Date.now();
  try {
    t.seed();
    const success = t.env.RECOMMENDATION_EMAIL.send;
    t.env.RECOMMENDATION_EMAIL.send = async () => {
      throw Error("private provider response");
    };
    assert.equal((await deliverNotifications(t.env, undefined, now)).failed, 1);
    assert.equal(
      (await deliverNotifications(t.env, undefined, now + 1000)).sent,
      0,
    );
    t.env.RECOMMENDATION_EMAIL.send = success;
    assert.equal(
      (await deliverNotifications(t.env, undefined, now + 900001)).sent,
      1,
    );
    const row = t.sql.prepare("SELECT * FROM recommendation_email").get();
    assert.equal(row.attempts, 2);
    assert.equal(row.last_code, null);
  } finally {
    t.sql.close();
  }
});
test("Concurrent notification dispatchers cannot send the same leased row", async () => {
  const t = setup();
  try {
    t.seed();
    await Promise.all([
      deliverNotifications(t.env),
      deliverNotifications(t.env),
    ]);
    assert.equal(t.messages.length, 1);
  } finally {
    t.sql.close();
  }
});
test("Expired leases can recover and retries are bounded", async () => {
  const t = setup(),
    now = Date.now();
  try {
    t.seed();
    t.sql
      .prepare(
        "UPDATE recommendation_email SET state='sending',lease_until=?,attempts=7",
      )
      .run(now - 1);
    t.env.RECOMMENDATION_EMAIL.send = async () => {
      throw Error();
    };
    assert.equal((await deliverNotifications(t.env, undefined, now)).failed, 1);
    assert.equal(
      (await deliverNotifications(t.env, undefined, now + 900001)).failed,
      0,
    );
    assert.equal(
      t.sql.prepare("SELECT attempts FROM recommendation_email").get().attempts,
      8,
    );
  } finally {
    t.sql.close();
  }
});
test("Missing email binding keeps saved notifications queued", async () => {
  const t = setup();
  try {
    t.seed();
    delete t.env.RECOMMENDATION_EMAIL;
    assert.deepEqual(await deliverNotifications(t.env), { sent: 0, failed: 0 });
    assert.equal(
      t.sql.prepare("SELECT state FROM recommendation_email").get().state,
      "pending",
    );
  } finally {
    t.sql.close();
  }
});
test("Maintenance removes expired unpublished records and old delivery metadata", async () => {
  const t = setup();
  try {
    t.seed("expired", Date.now() - 181 * 86400000);
    t.seed("keep");
    t.sql
      .prepare(
        "UPDATE recommendation_email SET state='sent',sent_at=? WHERE recommendation_id='keep'",
      )
      .run(Date.now() - 31 * 86400000);
    await maintainNotifications(t.env);
    assert.equal(
      t.sql.prepare("SELECT COUNT(*) AS n FROM recommendations").get().n,
      1,
    );
    assert.equal(
      t.sql.prepare("SELECT COUNT(*) AS n FROM recommendation_email").get().n,
      0,
    );
  } finally {
    t.sql.close();
  }
});
test("Production configuration uses the owned canonical domain and a recipient-restricted email binding", async () => {
  const pages = JSON.parse(await readFile("wrangler.jsonc", "utf8")),
    worker = JSON.parse(await readFile("worker/wrangler.jsonc", "utf8"));
  assert.equal(pages.vars.SITE_URL, "https://akshayvijaykhanna.dev");
  assert(worker.vars.ALLOWED_ORIGINS.split(",").includes(pages.vars.SITE_URL));
  assert(
    worker.vars.TURNSTILE_HOSTNAMES.split(",").includes(
      "akshayvijaykhanna.dev",
    ),
  );
  assert.equal(
    worker.send_email[0].destination_address,
    worker.vars.NOTIFICATION_TO,
  );
  assert.deepEqual(worker.triggers.crons, ["*/15 * * * *"]);
});
