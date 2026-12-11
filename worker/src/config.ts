import { AppError } from "./security.ts";
import type { Limits } from "./quota-engine.ts";
export function liveConfig(env: Record<string, any>): Limits {
  if (env.AI_ENABLED !== "true") throw new AppError("AI_DISABLED", 503);
  for (const key of [
    "GEMINI_API_KEY",
    "TURNSTILE_SECRET_KEY",
    "SESSION_SIGNING_SECRET",
    "IP_HASH_SECRET",
  ])
    if (typeof env[key] !== "string" || env[key].length < 20)
      throw new AppError("AI_UNAVAILABLE", 503);
  if (
    env.SESSION_SIGNING_SECRET.length < 32 ||
    env.IP_HASH_SECRET.length < 32 ||
    !env.QUOTA ||
    !env.GEMINI_MODEL ||
    !/^[a-z0-9.-]+$/.test(env.GEMINI_MODEL)
  )
    throw new AppError("AI_UNAVAILABLE", 503);
  const num = (key: string) => {
    const n = Number(env[key]);
    if (!Number.isSafeInteger(n) || n <= 0)
      throw new AppError("AI_UNAVAILABLE", 503);
    return n;
  };
  if (num("MAX_OUTPUT_TOKENS") > 400 || num("MODEL_TIMEOUT_MS") > 15000)
    throw new AppError("AI_UNAVAILABLE", 503);
  const verified = num("GEMINI_VERIFIED_DAILY_QUOTA"),
    verifiedRpm = num("GEMINI_VERIFIED_RPM"),
    verifiedTpm = num("GEMINI_VERIFIED_TPM");
  const daily = num("GLOBAL_DAILY_REQUEST_BUDGET"),
    rpm = num("GLOBAL_REQUESTS_PER_MINUTE"),
    tpm = num("GLOBAL_TOKENS_PER_MINUTE"),
    tokensDaily = num("GLOBAL_DAILY_TOKEN_BUDGET");
  if (
    daily > Math.floor(verified * 0.8) ||
    rpm > Math.floor(verifiedRpm * 0.8) ||
    tpm > Math.floor(verifiedTpm * 0.8) ||
    tokensDaily > daily * 20000
  )
    throw new AppError("AI_UNAVAILABLE", 503);
  return {
    daily,
    rpm,
    tpm,
    tokensDaily,
    sessionDaily: 5,
    ipDaily: 15,
    ipMinute: 3,
    globalConcurrent: 2,
    sessionConcurrent: 1,
    leaseMs: 30000,
  };
}
