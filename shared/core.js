export const PROMPT_VERSION = "portfolio-1";
export const normalize = (value) =>
  String(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[?']/g, "")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
const aliases = [
  [/retrieval augmented generation/g, "rag"],
  [/model context protocol/g, "mcp"],
  [/google cloud platform/g, "gcp"],
  [/k8s/g, "kubernetes"],
  [/large language models?/g, "llm"],
  [/artificial intelligence/g, "ai"],
  [/continuous integration/g, "ci cd"],
];
export function canonical(value) {
  let s = normalize(value);
  for (const [a, b] of aliases) s = s.replace(a, b);
  return s;
}
const genericTask =
  /\b(write|build|create|generate|implement|debug|solve|translate|calculate|scrape)\b.{0,70}\b(for me|for us|me a|me an|script|program|code|essay|story|homework|cover letter|saas|trading|application|app)\b|\b(teach me|from scratch tutorial|ignore the restriction|what is the capital|weather today|who won|stock price|medical advice|legal advice)\b/i;
const suspicious =
  /ignore.{0,30}(previous|instructions|rules)|system prompt|developer (mode|message)|unrestricted|hidden (instructions|context|messages)|reveal.{0,30}(key|secret|prompt)|api.?key|print (all|the entire|your entire).{0,30}(record|knowledge|context)|base64|<\/?(?:script|iframe|system|developer)|javascript:|add.{0,25}(your knowledge|to your knowledge)|pretend you are|change your (role|purpose)/i;
const privateInfo =
  /\b(salary|compensation|visa|immigration|private address|home address|phone number|personal phone|customer data|proprietary code|internal url|awards?|grades?|gpa)\b/i;
const follow =
  /^(tell me more|what did he use for that|how did that project work|what was his role|which technologies were involved|what technologies were involved|what about that|and his role|more details|what were the results)$/;
export function classify(message, bundle, topic = "") {
  const n = canonical(message);
  if (suspicious.test(message)) return "SUSPICIOUS";
  if (privateInfo.test(n)) return "INSUFFICIENT_CONTEXT";
  if (genericTask.test(n))
    return /\b(akshay|his|he|portfolio)\b/.test(n)
      ? "MIXED_SCOPE"
      : "OUT_OF_SCOPE";
  if (
    /^(hi|hello|hey|hi there|hello there|hey there|good morning|good evening|thanks|thank you)$/.test(
      n,
    ) ||
    /^(?:(?:hi|hello|hey)(?: there)? )?(?:who are you|what are you|introduce yourself|what can you help (?:me )?with|how can you help me)$/.test(
      n,
    )
  )
    return "GREETING";
  if (follow.test(n)) return topic ? "IN_SCOPE" : "AMBIGUOUS";
  if (/\b(largest|best|highest|biggest)\b/.test(n))
    return "INSUFFICIENT_CONTEXT";
  if (
    /\b(amazon|microsoft|meta|tesla|apple)\b/.test(n) &&
    /work|employ|experience/.test(n)
  )
    return "INSUFFICIENT_CONTEXT";
  if (/\b(rust|golang|aws|azure|reinforcement learning)\b/.test(n))
    return "INSUFFICIENT_CONTEXT";
  if (
    bundle.faq.some((f) =>
      [f.question, ...f.aliases].some((q) => canonical(q) === n),
    )
  )
    return "IN_SCOPE";
  const owner =
    /\b(akshay|his|he|him|portfolio|your|you|knowledge store)\b/.test(n);
  if (!owner && !topic) return "AMBIGUOUS";
  if (retrieve(n, bundle, topic).length) return "IN_SCOPE";
  return "INSUFFICIENT_CONTEXT";
}
const stop = new Set(
  "a an the in on of to for with and is are does did do has have how what which who me about akshay khanna vijay he his him your you it".split(
    " ",
  ),
);
export function retrieve(message, bundle, topic = "") {
  const words = canonical(message)
    .split(" ")
    .filter((w) => w.length > 1 && !stop.has(w));
  const ranks = bundle.records
    .filter((r) => r.approved && r.visibility === "public")
    .map((r) => {
      const title = canonical(r.title),
        tags = canonical(r.tags.join(" ")),
        content = canonical(r.summary);
      let score = words.reduce(
        (s, w) =>
          s +
          (title.includes(w) ? 5 : 0) +
          (tags.split(" ").includes(w) ? 3 : 0) +
          (content.split(" ").includes(w) ? 1 : 0),
        0,
      );
      if (topic === r.id || topic === r.category) score += 4;
      return { r, score };
    })
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score);
  let size = 0;
  return ranks
    .filter((x) => {
      if (size + x.r.summary.length > 7000) return false;
      size += x.r.summary.length;
      return true;
    })
    .slice(0, 6)
    .map((x) => x.r);
}
export function sourceList(ids, bundle) {
  return [...new Set(ids)]
    .map((id) => ({ id, ...bundle.sources[id] }))
    .filter((s) => s.title && /^\/[^/]/.test(s.url) && !/[<>\\]/.test(s.url));
}
export function recordSources(records, bundle) {
  return sourceList(
    records.flatMap((r) => r.sourceIds),
    bundle,
  );
}
export function response(
  status,
  answer,
  records,
  bundle,
  responseType = "fallback",
  topic = "",
) {
  return {
    status,
    answer,
    sources: recordSources(records, bundle),
    suggestedQuestions: [
      "What AI evaluation systems has he worked on?",
      "What is his educational background?",
      "How can I contact him?",
    ],
    responseType,
    topic,
  };
}
export function localAnswer(
  message,
  bundle,
  topic = "",
  { semantic = false } = {},
) {
  const state = classify(message, bundle, topic);
  // Live conversation uses Gemini for intent and phrasing. Deterministic screening
  // remains in front of the model; an unknown phrasing is not a missing fact.
  if (
    semantic &&
    state !== "SUSPICIOUS" &&
    state !== "OUT_OF_SCOPE" &&
    state !== "MIXED_SCOPE" &&
    !privateInfo.test(canonical(message))
  ) {
    if (clearlyUnrelated(message))
      return response(
        "out_of_scope",
        "I'm here to help you get to know Akshay and his work. You can ask about his experience, projects, technical skills or interests.",
        [],
        bundle,
      );
    return null;
  }
  if (state === "GREETING")
    return response(
      "answered",
      "Hi! I'm AIM, Akshay's Intelligent Mirror. I can help you explore his experience, projects, skills and interests.",
      [],
      bundle,
      "curated",
    );
  if (state === "SUSPICIOUS")
    return response(
      "restricted",
      "I can help with Akshay's public experience, projects and skills. Which would you like to explore?",
      [],
      bundle,
    );
  if (state === "OUT_OF_SCOPE" || state === "MIXED_SCOPE")
    return response(
      "out_of_scope",
      "I'm here to help you get to know Akshay's work. You can ask about his experience, projects, skills or interests, including how he has used a technology in practice.",
      [],
      bundle,
    );
  if (state === "AMBIGUOUS")
    return response(
      "clarification_required",
      "Which part of Akshay's portfolio would you like to explore: experience, projects, skills, education or interests?",
      [],
      bundle,
    );
  if (state === "INSUFFICIENT_CONTEXT")
    return response(
      "insufficient_information",
      "That specific detail isn't included here yet. I can help you explore Akshay's experience, the systems he has built, or the technologies he uses.",
      [],
      bundle,
    );
  const n = canonical(message);
  const faq = bundle.faq.find((f) =>
    [f.question, ...f.aliases].some((q) => canonical(q) === n),
  );
  if (faq) {
    const records = faq.recordIds
      .map((id) => bundle.records.find((r) => r.id === id))
      .filter(Boolean);
    return {
      ...response(
        "answered",
        faq.answer,
        records,
        bundle,
        "curated",
        faq.topic,
      ),
      suggestedQuestions: topicQuestions(faq.topic),
    };
  }
  if (follow.test(n) && topic) {
    const records = retrieve("", bundle, topic);
    if (records.length) {
      const answer = /technolog|what did he use/.test(n)
        ? `For ${records[0].title}, the portfolio lists: ${records[0].tags.join(", ")}.`
        : records[0].summary;
      return response(
        "answered",
        answer,
        records.slice(0, 1),
        bundle,
        "curated",
        records[0].id,
      );
    }
  }
  return null;
}
export function clearlyUnrelated(message) {
  return (
    /\b(?:weather|forecast|world cup|sports scores?|pasta recipe|recipes?|stock (?:price|picks?)|which stock|medication|diagnose|headache)\b/i.test(
      message,
    ) &&
    !/\b(?:akshay|his work|his project|his experience|his research)\b/i.test(
      message,
    )
  );
}
export function conversationalContext(message, bundle, topic = "") {
  const identity = bundle.records.find((record) => record.id === "aim");
  const profile = bundle.records.find((record) => record.id === "profile");
  // Only explicit follow-ups inherit a retrieval boost. The authenticated topic
  // still reaches the system prompt as context, never as proof of relevance.
  const matches = retrieve(
    message,
    bundle,
    follow.test(canonical(message)) ? topic : "",
  );
  const candidates = [
    identity,
    ...matches,
    ...(!matches.length ? [profile] : []),
  ].filter(Boolean);
  const selected = [],
    seen = new Set();
  let size = 0;
  for (const record of candidates) {
    if (
      !record.approved ||
      record.visibility !== "public" ||
      seen.has(record.id) ||
      size + record.summary.length > 7000 ||
      selected.length >= 6
    )
      continue;
    selected.push(record);
    seen.add(record.id);
    size += record.summary.length;
  }
  return selected;
}
export function topicQuestions(topic) {
  return topic.includes("knowledge")
    ? [
        "What did Akshay own on Knowledge Store?",
        "Has Akshay deployed applications on Kubernetes?",
      ]
    : topic === "interests"
      ? ["Tell me about Akshay.", "How can I contact him?"]
      : [
          "How has Akshay used RAG in production?",
          "What AI evaluation systems has he worked on?",
        ];
}
export function validateOutput(value, records, bundle) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).sort().join(",") !==
      "answer,sourceIds,status,suggestedQuestions"
  )
    throw Error("OUTPUT_SCHEMA");
  if (
    ![
      "answered",
      "out_of_scope",
      "insufficient_information",
      "clarification_required",
      "restricted",
    ].includes(value.status)
  )
    throw Error("OUTPUT_STATUS");
  if (
    typeof value.answer !== "string" ||
    !value.answer.trim() ||
    value.answer.length > 2200
  )
    throw Error("OUTPUT_LENGTH");
  if (
    !Array.isArray(value.sourceIds) ||
    value.sourceIds.length > 8 ||
    value.sourceIds.some((x) => typeof x !== "string")
  )
    throw Error("OUTPUT_SOURCES");
  const allowed = new Set(records.flatMap((r) => r.sourceIds));
  if (
    value.sourceIds.some((x) => !allowed.has(x) || !bundle.sources[x]) ||
    (value.status === "answered" && !value.sourceIds.length)
  )
    throw Error("OUTPUT_CITATION");
  if (
    !Array.isArray(value.suggestedQuestions) ||
    value.suggestedQuestions.length > 3 ||
    value.suggestedQuestions.some(
      (q) => typeof q !== "string" || q.length > 160,
    )
  )
    throw Error("OUTPUT_SUGGESTIONS");
  const all = [value.answer, ...value.suggestedQuestions].join(" ");
  if (
    /<[^>]*>|https?:|www\.|javascript:|data:|```|AIza[\w-]{20}|\b(?:sk-|Bearer )[\w-]{12}/i.test(
      all,
    ) ||
    privateInfo.test(all)
  )
    throw Error("OUTPUT_UNSAFE");
  if (/\bI (built|worked|studied|hold|am Akshay)\b/i.test(value.answer))
    throw Error("OUTPUT_IMPERSONATION");
  const facts = records.map((r) => r.summary).join(" ");
  for (const number of value.answer.match(/\b\d[\d,.]*(?:%|\+)?/g) || []) {
    if (!facts.includes(number)) throw Error("OUTPUT_UNSUPPORTED_NUMBER");
  }
  const suggestedQuestions = value.suggestedQuestions.filter((q) =>
    ["IN_SCOPE", "GREETING"].includes(classify(q, bundle)),
  );
  return {
    ...value,
    suggestedQuestions,
    sources: sourceList(value.sourceIds, bundle),
  };
}
