import { canonical, response, topicQuestions } from "../shared/core.js";
export const presetQuestions = [
  "What does he do?",
  "What is his past experience?",
  "What kind of opportunities is he looking for?",
  "What technologies does he work with?",
  "What is AIM?",
  "What gets his day started?",
];
export function presetAnswer(question, bundle) {
  const normalized = canonical(question);
  if (!presetQuestions.some((q) => canonical(q) === normalized)) return null;
  const faq = bundle.faq.find((f) =>
    [f.question, ...f.aliases].some((q) => canonical(q) === normalized),
  );
  if (!faq) return null;
  const records = faq.recordIds
    .map((id) =>
      bundle.records.find(
        (r) => r.id === id && r.approved && r.visibility === "public",
      ),
    )
    .filter(Boolean);
  if (records.length !== faq.recordIds.length) return null;
  return {
    ...response("answered", faq.answer, records, bundle, "curated", faq.topic),
    suggestedQuestions: topicQuestions(faq.topic),
  };
}
