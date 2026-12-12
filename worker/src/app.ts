import { handleReview, publicRecommendations } from "./review.ts";
import { handleRecommendation } from "./recommendations.ts";
import bundle from "../../knowledge/bundle.json" with { type: "json" };
import {
  localAnswer,
  conversationalContext,
  classify,
  retrieve,
  recordSources,
  validateOutput,
  canonical,
} from "../../shared/core.js";
import {
  AppError,
  readBody,
  signSession,
  verifySession,
  getCookie,
  sessionCookie,
  keyedHash,
  digest,
} from "./security.ts";
import { liveConfig } from "./config.ts";
import { pacificDay } from "./quota-engine.ts";
import { GeminiProvider, type AIProvider } from "./provider.ts";
export type Env = Record<string, any>;
const messages: Record<string, string> = {
  INVALID_REQUEST: "Please send a question about the portfolio.",
  CONTENT_TYPE: "This request format is not supported.",
  BODY_TOO_LARGE: "That message is too long. Please shorten it.",
  AUTH_REQUIRED: "Please complete verification to continue.",
  VERIFICATION_FAILED:
    "Verification could not be completed. Please try the challenge again.",
  AI_DISABLED:
    "Live AI answers are off. Quick questions and the traditional portfolio are still available.",
  AI_UNAVAILABLE:
    "Live AI answers are temporarily unavailable. Quick questions and the portfolio are still available.",
  DAILY_QUOTA_REACHED:
    "Live AI answers have reached their daily limit. Quick questions and the traditional portfolio are still available.",
  RATE_LIMITED:
    "You have reached the temporary chat limit. Please try again later or explore the portfolio.",
  BUSY: "The assistant is busy. Please try again shortly or choose a quick question.",
  DUPLICATE_REQUEST:
    "This request has already been submitted. No additional AI call was made.",
  REGION_UNAVAILABLE:
    "Live AI answers are not available for this session. Quick questions and the portfolio are still available.",
  PROVIDER_UNAVAILABLE:
    "The AI assistant is temporarily unavailable. You can still browse the portfolio.",
  PROVIDER_LIMIT:
    "Live AI answers are unavailable right now. Choose a quick question or browse the portfolio.",
  UPSTREAM_TIMEOUT:
    "The AI answer took too long. Choose a quick question or browse the portfolio.",
  FORBIDDEN: "This request is not available.",
};
function json(value: any, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      ...extra,
    },
  });
}
function error(code: string, status: number, rid: string) {
  return json(
    {
      status: "error",
      requestId: rid,
      error: { code, message: messages[code] || messages.AI_UNAVAILABLE },
    },
    status,
    status === 429 || code === "BUSY" ? { "Retry-After": "60" } : {},
  );
}
function region(request: Request, env: Env) {
  const country = request.headers.get("X-Portfolio-Country") || "";
  const countries = String(env.AI_ALLOWED_COUNTRIES || "")
    .split(",")
    .map((x) => x.trim());
  // Explicitly exclude unpaid-client restricted regions even if configured accidentally.
  const blocked = new Set(
    "AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE GB CH".split(
      " ",
    ),
  );
  if (
    !/^[A-Z]{2}$/.test(country) ||
    blocked.has(country) ||
    !countries.includes(country)
  )
    throw new AppError("REGION_UNAVAILABLE", 403);
}
export async function handle(
  request: Request,
  env: Env,
  deps: {
    fetch?: typeof fetch;
    provider?: AIProvider;
    waitUntil?: (promise: Promise<unknown>) => void;
  } = {},
) {
  const started = Date.now(),
    url = new URL(request.url);
  let rid = crypto.randomUUID(),
    invoked = false,
    responseType = "fallback",
    scope = "unclassified",
    result = "error",
    estimatedInputTokens = 0,
    reportedInputTokens = 0,
    reportedOutputTokens = 0;
  const finish = (r: Response) => {
    console.log(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        requestId: rid,
        applicationVersion: "2.0.0",
        knowledgeVersion: bundle.version,
        promptVersion: "portfolio-3",
        route: url.pathname,
        responseType,
        scopeClassification: scope,
        result,
        latencyMs: Date.now() - started,
        providerInvoked: invoked,
        cacheHit: false,
        estimatedInputTokens,
        reportedInputTokens,
        reportedOutputTokens,
      }),
    );
    return r;
  };
  try {
    if (url.pathname === "/api/public-recommendations")
      return publicRecommendations(request, env);
    if (url.pathname === "/api/recommendation-review")
      return handleReview(request, env);
    if (url.pathname === "/api/health" && request.method === "GET")
      return json({ status: "ok" });
    if (url.pathname === "/api/status" && request.method === "GET") {
      let liveAI = false;
      try {
        liveConfig(env);
        liveAI = true;
      } catch {}
      const session = liveAI
        ? await verifySession(env.SESSION_SIGNING_SECRET, getCookie(request))
        : null;
      return json({ liveAI, sessionVerified: Boolean(session) });
    }
    const allowed = String(env.ALLOWED_ORIGINS || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
      origin = request.headers.get("Origin");
    if (!origin || !allowed.includes(origin))
      return finish(error("FORBIDDEN", 403, rid));
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Allow-Credentials": "true",
          Vary: "Origin",
        },
      });
    if (url.pathname === "/api/recommendations")
      return handleRecommendation(
        request,
        env,
        deps.fetch || fetch,
        deps.waitUntil,
      );
    if (request.method !== "POST")
      return finish(error("INVALID_REQUEST", 405, rid));
    if (!["/api/session", "/api/chat", "/api/reset"].includes(url.pathname))
      return finish(error("INVALID_REQUEST", 404, rid));
    const fields =
      url.pathname === "/api/session"
        ? ["turnstileToken", "adultConfirmed"]
        : url.pathname === "/api/chat"
          ? ["message", "requestId"]
          : [];
    const body = await readBody(request, fields);
    const limits = liveConfig(env);
    region(request, env);
    const coordinator = env.QUOTA.getByName("portfolio-global-v1");
    await coordinator.maintain();
    const rawIP = request.headers.get("X-Portfolio-IP");
    if (!rawIP) throw new AppError("FORBIDDEN", 403);
    const ip = await keyedHash(
      env.IP_HASH_SECRET,
      pacificDay(Date.now()) + ":" + rawIP,
    );
    const cheap = await coordinator.cheap(ip, Date.now());
    if (!cheap.ok) throw new AppError("RATE_LIMITED", 429);
    if (url.pathname === "/api/session") {
      if (
        typeof body.turnstileToken !== "string" ||
        !body.turnstileToken ||
        body.turnstileToken.length > 2048
      )
        throw new AppError("INVALID_REQUEST");
      const check = await (deps.fetch || fetch)(
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            secret: env.TURNSTILE_SECRET_KEY,
            response: body.turnstileToken,
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!check.ok) throw new AppError("VERIFICATION_FAILED", 403);
      const verification = (await check.json()) as any;
      const age = Date.now() - Date.parse(verification.challenge_ts);
      if (
        !verification.success ||
        verification.action !== "portfolio-chat" ||
        !String(env.TURNSTILE_HOSTNAMES || "")
          .split(",")
          .includes(verification.hostname) ||
        !Number.isFinite(age) ||
        age < 0 ||
        age > 300000
      )
        throw new AppError("VERIFICATION_FAILED", 403);
      if (
        !(await coordinator.claim(
          await digest(body.turnstileToken),
          Date.now(),
        ))
      )
        throw new AppError("VERIFICATION_FAILED", 403);
      const token = await signSession(
        env.SESSION_SIGNING_SECRET,
        crypto.randomUUID(),
      );
      result = "verified";
      return finish(
        json({ status: "verified", expiresIn: 1800 }, 200, {
          "Set-Cookie": sessionCookie(token),
        }),
      );
    }
    const session = await verifySession(
      env.SESSION_SIGNING_SECRET,
      getCookie(request),
    );
    if (!session) throw new AppError("AUTH_REQUIRED", 401);
    if (url.pathname === "/api/reset") {
      await coordinator.setTopic(session.id, "", session.exp);
      result = "reset";
      return finish(json({ status: "reset" }));
    }
    if (
      typeof body.message !== "string" ||
      !body.message.trim() ||
      body.message.length > 1000 ||
      typeof body.requestId !== "string" ||
      !/^[a-f0-9-]{36}$/i.test(body.requestId)
    )
      throw new AppError("INVALID_REQUEST");
    rid = body.requestId;
    const topic = (await coordinator.getTopic(session.id, Date.now())) || "";
    scope = classify(body.message, bundle, topic);
    const local = localAnswer(body.message, bundle, topic, { semantic: true });
    if (local) {
      responseType = local.responseType;
      result = local.status;
      if (local.topic)
        await coordinator.setTopic(session.id, local.topic, session.exp);
      return finish(json({ ...local, requestId: rid }));
    }
    const records = conversationalContext(body.message, bundle, topic);
    if (!records.length) {
      result = "insufficient_information";
      return finish(
        json({
          status: result,
          answer:
            "That detail isn't included here yet. I can help you explore Akshay's experience, projects or technical skills.",
          sources: [],
          suggestedQuestions: [],
          responseType: "fallback",
          requestId: rid,
        }),
      );
    }
    const tokens =
      new TextEncoder().encode(JSON.stringify(records) + body.message).length +
      5000 +
      400;
    estimatedInputTokens = tokens;
    if (tokens > 20000) throw new AppError("AI_UNAVAILABLE", 503);
    const reservation = await coordinator.reserve(
      session.id,
      ip,
      rid,
      await digest(canonical(body.message)),
      tokens,
      limits,
      Date.now(),
    );
    if (!reservation.ok)
      throw new AppError(
        reservation.code,
        reservation.code === "DUPLICATE_REQUEST" ? 409 : 429,
      );
    let providerStage = "generation";
    try {
      invoked = true;
      const provider = deps.provider || new GeminiProvider(env);
      const generated = await provider.generate({
        message: body.message,
        topic,
        records,
        sourceIds: recordSources(records, bundle).map((s) => s.id),
      });
      reportedInputTokens = generated.inputTokens;
      reportedOutputTokens = generated.outputTokens;
      providerStage = "validation";
      const valid = validateOutput(generated.value, records, bundle);
      responseType = "generated";
      result = valid.status;
      providerStage = "topic_update";
      const citedRecord = records.find(
        (record) =>
          record.id !== "aim" &&
          record.sourceIds.some((id: string) => valid.sourceIds.includes(id)),
      );
      const nextTopic = citedRecord?.id || topic;
      if (nextTopic)
        await coordinator.setTopic(session.id, nextTopic, session.exp);
      return finish(
        json({
          status: valid.status,
          answer: valid.answer,
          sources: valid.sources,
          suggestedQuestions: valid.suggestedQuestions,
          responseType,
          requestId: rid,
          topic: nextTopic,
        }),
      );
    } catch (e) {
      const name = (e as Error).name,
        code = (e as Error).message;
      const safeFailure =
        /^(OUTPUT_[A-Z_]+|PROVIDER_LIMIT|PROVIDER_UNAVAILABLE)$/.test(code)
          ? code
          : "UNEXPECTED_" +
            providerStage.toUpperCase() +
            "_" +
            (["TypeError", "SyntaxError", "RangeError", "Error"].includes(name)
              ? name
              : "Error");
      console.log(
        JSON.stringify({
          event: "provider_failure",
          requestId: rid,
          reason: safeFailure,
        }),
      );
      throw new AppError(
        name === "TimeoutError" || name === "AbortError"
          ? "UPSTREAM_TIMEOUT"
          : ["PROVIDER_LIMIT", "PROVIDER_UNAVAILABLE"].includes(code)
            ? code
            : "AI_UNAVAILABLE",
        name === "TimeoutError" ? 504 : 503,
      );
    } finally {
      try {
        await coordinator.release(session.id, rid);
      } catch {
        /* Lease expires; inference is never refunded. */
      }
    }
  } catch (e) {
    const problem =
      e instanceof AppError ? e : new AppError("AI_UNAVAILABLE", 503);
    result = problem.code;
    return finish(error(problem.code, problem.http, rid));
  }
}
