export interface Store {
  get<T = any>(key: string): T | undefined;
  put(key: string, value: any, expires: number): void;
  delete(key: string): void;
  keys(prefix: string): string[];
  clean(now: number): void;
}
export interface Limits {
  daily: number;
  rpm: number;
  tpm: number;
  tokensDaily: number;
  sessionDaily: number;
  ipDaily: number;
  ipMinute: number;
  globalConcurrent: number;
  sessionConcurrent: number;
  leaseMs: number;
}
export function pacificDay(now: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function take(
  store: Store,
  key: string,
  max: number,
  amount: number,
  expires: number,
) {
  const n = store.get<number>(key) || 0;
  if (n + amount > max) return false;
  store.put(key, n + amount, expires);
  return true;
}
export class QuotaEngine {
  store: Store;
  constructor(store: Store) {
    this.store = store;
  }
  cheap(ip: string, now: number) {
    const s = this.store,
      minute = Math.floor(now / 60000),
      day = pacificDay(now),
      end = now + 172800000;
    s.clean(now);
    if (
      !take(s, `cheap-global-day:${day}`, 4000, 1, end) ||
      !take(s, `cheap-global-minute:${minute}`, 120, 1, now + 120000)
    )
      return { ok: false, code: "RATE_LIMITED" };
    if (
      !take(s, `cheap-ip:${day}:${ip}`, 100, 1, end) ||
      !take(s, `cheap-ip-minute:${minute}:${ip}`, 10, 1, now + 120000)
    )
      return { ok: false, code: "RATE_LIMITED" };
    return { ok: true };
  }
  claim(tokenHash: string, now: number) {
    const key = "challenge:" + tokenHash;
    if (this.store.get(key)) return false;
    this.store.put(key, true, now + 600000);
    return true;
  }
  topic(sid: string, now: number) {
    const v = this.store.get<{ topic: string; expires: number }>(
      "topic:" + sid,
    );
    return v && v.expires > now ? v.topic : "";
  }
  setTopic(sid: string, topic: string, expires: number) {
    this.store.put("topic:" + sid, { topic, expires }, expires);
  }
  reserve(
    sid: string,
    ip: string,
    rid: string,
    fingerprint: string,
    tokens: number,
    l: Limits,
    now: number,
  ) {
    const s = this.store,
      day = pacificDay(now),
      minute = Math.floor(now / 60000),
      end = now + 172800000;
    s.clean(now);
    const key = `request:${sid}:${rid}`,
      existing = s.get(key);
    if (existing) return { ok: false, code: "DUPLICATE_REQUEST" };
    const leases = s
      .keys("lease:")
      .map((k) => s.get<{ sid: string }>(k))
      .filter(Boolean);
    if (
      leases.length >= l.globalConcurrent ||
      leases.filter((x) => x!.sid === sid).length >= l.sessionConcurrent
    )
      return { ok: false, code: "BUSY" };
    const counters: [string, number, number, number][] = [
      [`global-day:${day}`, l.daily, 1, end],
      [`global-minute:${minute}`, l.rpm, 1, now + 120000],
      [`token-minute:${minute}`, l.tpm, tokens, now + 120000],
      [`token-day:${day}`, l.tokensDaily, tokens, end],
      [`session-day:${day}:${sid}`, l.sessionDaily, 1, end],
      [`ip-day:${day}:${ip}`, l.ipDaily, 1, end],
      [`ip-minute:${minute}:${ip}`, l.ipMinute, 1, now + 120000],
    ];
    for (const [k, max, amount] of counters)
      if ((s.get<number>(k) || 0) + amount > max)
        return {
          ok: false,
          code:
            k.startsWith("global-day") || k.startsWith("token-day")
              ? "DAILY_QUOTA_REACHED"
              : "RATE_LIMITED",
        };
    for (const [k, , amount, expiry] of counters)
      s.put(k, (s.get<number>(k) || 0) + amount, expiry);
    s.put(key, { reserved: true }, end);
    s.put(`lease:${sid}:${rid}`, { sid }, now + l.leaseMs);
    return { ok: true };
  }
  release(sid: string, rid: string) {
    this.store.delete(`lease:${sid}:${rid}`);
  }
}
