import { keyedHash, AppError, readBody } from "./security.ts";
type Env = Record<string, any>;
const duration = 7 * 86400000,
  enc = new TextEncoder();
function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}
function decode(value: string) {
  return Uint8Array.from(
    atob(value.replace(/-/g, "+").replace(/_/g, "/")),
    (x) => x.charCodeAt(0),
  );
}
export async function signReviewToken(
  secret: string,
  id: string,
  now = Date.now(),
) {
  const payload = encode(
    enc.encode(
      JSON.stringify({
        purpose: "recommendation-review",
        v: 1,
        id,
        iat: now,
        exp: now + duration,
      }),
    ),
  );
  return (
    payload +
    "." +
    (await keyedHash(secret, "recommendation-review:" + payload))
  );
}
export async function verifyReviewToken(
  secret: string,
  token: unknown,
  now = Date.now(),
) {
  try {
    if (typeof token !== "string" || token.length > 1024) return null;
    const [payload, signature, ...extra] = token.split(".");
    if (extra.length || !payload || !signature) return null;
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    if (
      !(await crypto.subtle.verify(
        "HMAC",
        key,
        decode(signature),
        enc.encode("recommendation-review:" + payload),
      ))
    )
      return null;
    const value = JSON.parse(new TextDecoder().decode(decode(payload)));
    return value.purpose === "recommendation-review" &&
      value.v === 1 &&
      typeof value.id === "string" &&
      /^[a-zA-Z0-9-]{1,64}$/.test(value.id) &&
      Number.isSafeInteger(value.iat) &&
      Number.isSafeInteger(value.exp) &&
      value.iat <= now &&
      value.exp > now &&
      value.exp - value.iat === duration
      ? value
      : null;
  } catch {
    return null;
  }
}
function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
export async function handleReview(request: Request, env: Env) {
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
            message:
              "Open the private review link from your notification email.",
          },
        },
        405,
      );
    const body = await readBody(request, ["token", "decision"], 2048);
    if (!["preview", "approve", "reject"].includes(body.decision))
      throw new AppError("INVALID_REQUEST");
    if (!env.RECOMMENDATIONS_DB || !env.SESSION_SIGNING_SECRET)
      throw new AppError("REVIEW_UNAVAILABLE", 503);
    const claim = await verifyReviewToken(
      env.SESSION_SIGNING_SECRET,
      body.token,
    );
    if (!claim) throw new AppError("LINK_INVALID", 403);
    const db = env.RECOMMENDATIONS_DB as D1Database;
    const row = await db
      .prepare(
        "SELECT id,name,role,company,recommendation,linkedin,status,created_at FROM recommendations WHERE id=?",
      )
      .bind(claim.id)
      .first();
    if (!row) throw new AppError("NOT_FOUND", 404);
    if (body.decision === "preview")
      return json({ status: "ready", recommendation: row });
    const status = body.decision === "approve" ? "approved" : "rejected";
    const changed = await db
      .prepare(
        "UPDATE recommendations SET status=? WHERE id=? AND status='pending' RETURNING status",
      )
      .bind(status, claim.id)
      .first();
    if (!changed)
      return json(
        {
          status: "already_reviewed",
          decision: row.status,
          message:
            "This recommendation has already been reviewed. Its decision has not been changed.",
        },
        409,
      );
    return json({
      status,
      message:
        status === "approved"
          ? "Approved. This recommendation is now available on your portfolio."
          : "Rejected. This recommendation will remain private.",
    });
  } catch (e) {
    const code = e instanceof AppError ? e.code : "REVIEW_UNAVAILABLE";
    const messages: Record<string, string> = {
      LINK_INVALID:
        "This private link is invalid or has expired. Review links are valid for seven days.",
      NOT_FOUND: "This submission is no longer in the inbox.",
      FORBIDDEN: "This request is not available.",
      INVALID_REQUEST: "Please choose Approve or Reject.",
    };
    return json(
      {
        error: {
          code,
          message:
            messages[code] ||
            "The review could not be completed. Please try again. Nothing has been published by this request.",
        },
      },
      e instanceof AppError ? e.http : 503,
    );
  }
}
export async function publicRecommendations(request: Request, env: Env) {
  if (request.method !== "GET")
    return json({ error: { code: "METHOD_NOT_ALLOWED" } }, 405);
  try {
    if (!env.RECOMMENDATIONS_DB) throw Error();
    const rows = await (env.RECOMMENDATIONS_DB as D1Database)
      .prepare(
        "SELECT id,name,role,company,recommendation,linkedin,created_at FROM recommendations WHERE status='approved' ORDER BY created_at DESC,id LIMIT 100",
      )
      .all<{
        id: string;
        name: string;
        role: string;
        company: string;
        recommendation: string;
        linkedin: string;
        created_at: number;
      }>();
    const items = rows.results.map((row, index) => ({
      id: row.id,
      name: row.name,
      designation: row.role,
      organization: row.company || "",
      recommendation: row.recommendation,
      linkedinUrl: row.linkedin || null,
      date: new Date(row.created_at).toISOString().slice(0, 10),
      approved: true,
      mock: false,
      displayOrder: index,
    }));
    return json({ preview: false, items });
  } catch {
    return json(
      {
        error: {
          code: "RECOMMENDATIONS_UNAVAILABLE",
          message: "Recommendations are temporarily unavailable.",
        },
      },
      503,
    );
  }
}
