import { DurableObject } from "cloudflare:workers";
import { QuotaEngine, type Store, type Limits } from "./quota-engine.ts";
export class QuotaCoordinator extends DurableObject {
  engine: QuotaEngine;
  constructor(ctx: DurableObjectState, env: any) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec(
      "CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL, expires INTEGER NOT NULL)",
    );
    sql.exec("CREATE INDEX IF NOT EXISTS state_expiry ON state(expires)");
    const store: Store = {
      get: <T>(key: string) => {
        const row = sql
          .exec<{ value: string }>("SELECT value FROM state WHERE key=?", key)
          .toArray()[0];
        return row ? (JSON.parse(row.value) as T) : undefined;
      },
      put: (key, value, expires) => {
        sql.exec(
          "INSERT INTO state(key,value,expires) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, expires=excluded.expires",
          key,
          JSON.stringify(value),
          expires,
        );
      },
      delete: (key) => {
        sql.exec("DELETE FROM state WHERE key=?", key);
      },
      keys: (prefix) =>
        sql
          .exec<{ key: string }>(
            "SELECT key FROM state WHERE key LIKE ?",
            prefix + "%",
          )
          .toArray()
          .map((x) => x.key),
      clean: (now) => {
        sql.exec("DELETE FROM state WHERE expires<=?", now);
      },
    };
    this.engine = new QuotaEngine(store);
  }
  cheap(ip: string, now: number) {
    return this.ctx.storage.transactionSync(() => this.engine.cheap(ip, now));
  }
  claim(hash: string, now: number) {
    return this.ctx.storage.transactionSync(() => this.engine.claim(hash, now));
  }
  getTopic(sid: string, now: number) {
    return this.engine.topic(sid, now);
  }
  setTopic(sid: string, topic: string, expires: number) {
    this.engine.setTopic(sid, topic, expires);
  }
  reserve(
    sid: string,
    ip: string,
    rid: string,
    fingerprint: string,
    tokens: number,
    limits: Limits,
    now: number,
  ) {
    return this.ctx.storage.transactionSync(() =>
      this.engine.reserve(sid, ip, rid, fingerprint, tokens, limits, now),
    );
  }
  release(sid: string, rid: string) {
    this.engine.release(sid, rid);
  }
  async alarm() {
    this.ctx.storage.sql.exec("DELETE FROM state WHERE expires<=?", Date.now());
    await this.ctx.storage.setAlarm(Date.now() + 3600000);
  }
  async maintain() {
    if (!(await this.ctx.storage.getAlarm()))
      await this.ctx.storage.setAlarm(Date.now() + 3600000);
  }
}
