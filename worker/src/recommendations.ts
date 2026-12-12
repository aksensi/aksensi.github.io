import { deliverNotifications } from "./notifications.ts";
import { AppError, readBody, keyedHash, digest } from "./security.ts";
type Env = Record<string, any>;
const json = (value: unknown, status = 200, retryAfter = 86400) =>
  Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
      ...(status === 429 ? { "Retry-After": String(retryAfter) } : {}),
    },
  });
export function validateRecommendation(body: Record<string, unknown>) {
  const text = (field: string, min: number, max: number) => {
    const value = body[field];
    if (
      typeof value !== "string" ||
      value.trim().length < min ||
      value.trim().length > max ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
    )
      throw new AppError("INVALID_RECOMMENDATION");
    return value.trim();
  };
  const name = text("name", 2, 100),
    role = text("role", 2, 140),
    company = text("company", 1, 140),
    recommendation = text("recommendation", 20, 3000);
  if (/[\r\n]/.test(name + role + company))
    throw new AppError("INVALID_RECOMMENDATION");
  let linkedin = "";
  if (body.linkedin !== undefined && body.linkedin !== "") {
    if (typeof body.linkedin !== "string" || body.linkedin.length > 300)
      throw new AppError("INVALID_LINKEDIN");
    try {
      const url = new URL(body.linkedin.trim());
      if (
        url.protocol !== "https:" ||
        !["linkedin.com", "www.linkedin.com"].includes(url.hostname) ||
        url.username ||
        url.password ||
        url.port ||
        !/^\/in\/[a-zA-Z0-9_%~-]+\/?$/.test(url.pathname)
      )
        throw Error();
      url.search = "";
      url.hash = "";
      linkedin = url.href;
    } catch {
      throw new AppError("INVALID_LINKEDIN");
    }
  }
  if (
    typeof body.turnstileToken !== "string" ||
    !body.turnstileToken ||
    body.turnstileToken.length > 2048
  )
    throw new AppError("VERIFICATION_REQUIRED", 403);
  if (body.website !== "" && body.website !== undefined)
    throw new AppError("INVALID_RECOMMENDATION");
  return {
    name,
    role,
    company,
    recommendation,
    linkedin,
    token: body.turnstileToken,
  };
}
export async function handleRecommendation(
  request: Request,
  env: Env,
  send: typeof fetch = fetch,
  waitUntil?: (promise: Promise<unknown>) => void,
) {
  try {
    const origin = request.headers.get("Origin");
    if (
      !origin ||
      !String(env.ALLOWED_ORIGINS || "")
        .split(",")
        .map((x) => x.trim())
        .includes(origin)
    )
      throw new AppError("FORBIDDEN", 403);
    if (request.method !== "POST")
      return json(
        {
          error: {
            code: "METHOD_NOT_ALLOWED",
            message: "Submit the testimonial form to continue.",
          },
        },
        405,
      );
    const body = await readBody(
      request,
      [
        "name",
        "role",
        "company",
        "recommendation",
        "linkedin",
        "website",
        "turnstileToken",
      ],
      20000,
    );
    const data = validateRecommendation(body);
    if (
      !env.RECOMMENDATIONS_DB ||
      !env.TURNSTILE_SECRET_KEY ||
      !env.IP_HASH_SECRET ||
      !env.QUOTA
    )
      throw new AppError("RECOMMENDATIONS_UNAVAILABLE", 503);
    const rawIP = request.headers.get("X-Portfolio-IP");
    if (!rawIP) throw new AppError("FORBIDDEN", 403);
    const now = Date.now(),
      start = Math.floor(now / 86400000) * 86400000;
    const ip = await keyedHash(
      env.IP_HASH_SECRET,
      "recommendation:" + start + ":" + rawIP,
    );
    // Bound invalid verification attempts before D1 queries and outbound Siteverify calls.
    // Reuse the atomic global/IP limiter; this does not consume Gemini inference quota.
    const attempt = await env.QUOTA.getByName("portfolio-global-v1").cheap(
      "testimonial:" + ip,
      now,
    );
    if (!attempt.ok) throw new AppError("RECOMMENDATION_RATE_LIMIT", 429);
    const db = env.RECOMMENDATIONS_DB as D1Database;
    const counts = await db
      .prepare(
        "SELECT COUNT(*) AS total, SUM(CASE WHEN ip_hash=? THEN 1 ELSE 0 END) AS visitor FROM recommendations WHERE created_at>=?",
      )
      .bind(ip, start)
      .first<{ total: number; visitor: number }>();
    if ((counts?.total || 0) >= 30 || (counts?.visitor || 0) >= 3)
      throw new AppError("RECOMMENDATION_LIMIT", 429);
    const check = await send(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: env.TURNSTILE_SECRET_KEY,
          response: data.token,
        }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!check.ok) throw new AppError("VERIFICATION_FAILED", 403);
    const verification = (await check.json()) as any;
    const age = now - Date.parse(verification.challenge_ts);
    if (
      !verification.success ||
      verification.action !== "portfolio-recommendation" ||
      !String(env.TURNSTILE_HOSTNAMES || "")
        .split(",")
        .includes(verification.hostname) ||
      !Number.isFinite(age) ||
      age < -10000 ||
      age > 300000
    )
      throw new AppError("VERIFICATION_FAILED", 403);
    const tokenHash = await digest(data.token),
      id = crypto.randomUUID();
    // One atomic INSERT checks concurrent daily limits, capacity and replay.
    const results = await db.batch([
      db
        .prepare(
          "DELETE FROM recommendations WHERE status!='approved' AND created_at<?",
        )
        .bind(now - 180 * 86400000),
      db
        .prepare(
          `INSERT INTO recommendations (id,name,role,company,recommendation,linkedin,created_at,ip_hash,token_hash)
       SELECT ?,?,?,?,?,?,?,?,? WHERE
       (SELECT COUNT(*) FROM recommendations WHERE created_at>=?)<30 AND
       (SELECT COUNT(*) FROM recommendations WHERE ip_hash=? AND created_at>=?)<3 AND
       (SELECT COUNT(*) FROM recommendations WHERE status='pending')<1000 AND
       NOT EXISTS(SELECT 1 FROM recommendations WHERE token_hash=?)`,
        )
        .bind(
          id,
          data.name,
          data.role,
          data.company,
          data.recommendation,
          data.linkedin,
          now,
          ip,
          tokenHash,
          start,
          ip,
          start,
          tokenHash,
        ),
      db
        .prepare(
          "INSERT OR IGNORE INTO recommendation_email (recommendation_id) SELECT id FROM recommendations WHERE id=?",
        )
        .bind(id),
    ]);
    if (!results[1].meta.changes)
      throw new AppError("RECOMMENDATION_LIMIT", 429);
    const notify = deliverNotifications(env, id).catch(() => ({
      sent: 0,
      failed: 1,
    }));
    if (waitUntil) waitUntil(notify);
    else await notify;
    return json(
      {
        status: "received",
        message: "Thank you. Your testimonial has been received for review.",
      },
      201,
    );
  } catch (e) {
    const code = e instanceof AppError ? e.code : "RECOMMENDATIONS_UNAVAILABLE";
    const messages: Record<string, string> = {
      INVALID_RECOMMENDATION:
        "Please enter your name, role, company and a testimonial of 20 to 3,000 characters.",
      INVALID_LINKEDIN:
        "Use a LinkedIn profile URL starting with https://www.linkedin.com/in/, or leave it blank.",
      VERIFICATION_REQUIRED: "Please complete verification and try again.",
      VERIFICATION_FAILED:
        "Verification expired or could not be completed. Please try again.",
      RECOMMENDATION_RATE_LIMIT:
        "Too many submission attempts. Please wait a minute and try again.",
      RECOMMENDATION_LIMIT:
        "The submission limit has been reached. Please try tomorrow or email Akshay.",
      FORBIDDEN: "This request is not available.",
    };
    return json(
      {
        error: {
          code,
          message:
            messages[code] ||
            "Testimonials are temporarily unavailable. Your text is still here. Please try again or email Akshay.",
        },
      },
      e instanceof AppError ? e.http : 503,
      code === "RECOMMENDATION_RATE_LIMIT" ? 60 : 86400,
    );
  }
}
