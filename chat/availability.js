const quotaCodes = new Set([
  "DAILY_QUOTA_REACHED",
  "PROVIDER_LIMIT",
  "RATE_LIMITED",
]);
export function quotaFallback(code) {
  if (!quotaCodes.has(code)) return null;
  return {
    status: "insufficient_information",
    answer:
      "Live AI answers have reached their free usage limit for now. Email Akshay to learn more, or continue with the available quick questions.",
    sources: [],
    suggestedQuestions: [
      "What does Akshay currently do?",
      "How can I contact him?",
    ],
    responseType: "fallback",
    contact: true,
  };
}
export function quotaCooldown(code, now = Date.now()) {
  return now + (code === "DAILY_QUOTA_REACHED" ? 86400000 : 60000);
}
