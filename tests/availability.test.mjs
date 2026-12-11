import test from "node:test";
import assert from "node:assert/strict";
import { quotaFallback, quotaCooldown } from "../chat/availability.js";
for (const code of ["DAILY_QUOTA_REACHED", "PROVIDER_LIMIT", "RATE_LIMITED"]) {
  test(`Free quota fallback offers contact: ${code}`, () => {
    const answer = quotaFallback(code);
    assert.equal(answer.contact, true);
    assert.equal(answer.responseType, "fallback");
    assert(answer.answer.includes("Email Akshay"));
    assert.equal(answer.suggestedQuestions.length, 2);
  });
}
test("Unrelated errors do not masquerade as quota exhaustion", () => {
  assert.equal(quotaFallback("AUTH_REQUIRED"), null);
  assert.equal(quotaFallback("AI_UNAVAILABLE"), null);
});
test("Short limits have a bounded cooldown; reset does not clear it", () => {
  assert.equal(quotaCooldown("PROVIDER_LIMIT", 1000), 61000);
  assert.equal(quotaCooldown("DAILY_QUOTA_REACHED", 1000), 86401000);
});
