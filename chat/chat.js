import "../shared/theme.js?v=palette-4";
import { presetAnswer } from "./presets.js";
import { quotaFallback, quotaCooldown } from "./availability.js";
import {
  localAnswer,
  retrieve,
  recordSources,
  topicQuestions,
} from "../shared/core.js";
const $ = (s) => document.querySelector(s),
  input = $("#question"),
  form = $("#chat-form"),
  send = $("#send"),
  status = $("#chat-status"),
  errors = $("#chat-error"),
  thread = $("#messages");
let bundle,
  config = { liveAI: false, turnstileSiteKey: "" },
  topic = "",
  busy = false,
  verified = false,
  widget = null,
  verificationPending = false,
  generation = 0,
  quotaNotice = null;
const setStatus = (text) => {
  status.textContent = text;
};
function emailLink() {
  const link = document.createElement("a");
  link.href = "mailto:akshayvijaykhanna@gmail.com";
  link.className = "button primary contact-action";
  link.textContent = "Email Akshay";
  return link;
}
function fail(text, contact = false) {
  errors.textContent = text;
  if (contact) errors.append(emailLink());
  errors.hidden = false;
  setStatus("Quick questions and the portfolio remain available.");
}
function nearBottom() {
  return document.documentElement.scrollHeight - scrollY - innerHeight < 220;
}
function textWithBold(target, text) {
  for (const [i, piece] of text.split(/(\*\*[^*\n]+\*\*)/g).entries()) {
    if (piece.startsWith("**") && piece.endsWith("**")) {
      const b = document.createElement("strong");
      b.textContent = piece.slice(2, -2);
      target.append(b);
    } else target.append(document.createTextNode(piece));
  }
}
function append(role, text, answer) {
  const followScroll = nearBottom(),
    article = document.createElement("article");
  article.className = "message " + role;
  const label = document.createElement("p");
  label.className = "message-label";
  label.textContent = role === "user" ? "You" : "AIM";
  const body = document.createElement("div");
  body.className = "message-body";
  textWithBold(body, text);
  article.append(label, body);
  if (answer) {
    const sources = document.createElement("div");
    sources.className = "sources";
    sources.setAttribute("aria-label", "Sources");
    for (const source of answer.sources || []) {
      const approved = bundle.sources[source.id];
      if (!approved || approved.url !== source.url) continue;
      const a = document.createElement("a");
      a.href = approved.url;
      a.textContent = approved.title;
      sources.append(a);
    }
    if (sources.children.length) article.append(sources);
    const tools = document.createElement("div");
    tools.className = "message-tools";
    const type = document.createElement("span");
    type.className = "answer-type";
    type.textContent =
      answer.responseType === "generated"
        ? "Live AI answer"
        : answer.responseType === "curated"
          ? "Quick answer"
          : answer.contact === true
            ? "Live AI limit reached"
            : "Portfolio reference";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-answer";
    copy.textContent = "Copy answer";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = "Copied";
      } catch {
        setStatus("Copy is unavailable. You can select the answer text.");
      }
    });
    tools.append(type, copy);
    article.append(tools);
    if (answer.contact === true) article.append(emailLink());
    if (answer.suggestedQuestions?.length) {
      const follow = document.createElement("div");
      follow.className = "followups";
      for (const q of answer.suggestedQuestions.slice(0, 3)) {
        if (typeof q !== "string" || q.length > 160) continue;
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = q;
        b.addEventListener("click", () => ask(q));
        follow.append(b);
      }
      article.append(follow);
    }
  }
  document.body.classList.add("has-conversation");
  thread.hidden = false;
  $("#chat-toolbar").hidden = false;
  thread.append(article);
  while (thread.children.length > 40) thread.firstElementChild.remove();
  if (followScroll)
    article.scrollIntoView({ block: "nearest", behavior: "instant" });
  return article;
}
function resizeComposer() {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
  form.parentElement.classList.toggle(
    "composer-expanded",
    input.scrollHeight > window.innerHeight * 0.45,
  );
}
window.addEventListener("resize", resizeComposer);
resizeComposer();
function setBusy(value) {
  busy = value;
  $("#typing-indicator").hidden = !value;
  input.placeholder = value ? "" : "Ask AIM about Akshay...";
  resizeComposer();
  send.disabled = value;
  input.disabled = value;
  form.setAttribute("aria-busy", String(value));
  send.setAttribute("aria-busy", String(value));
  send.setAttribute("aria-label", value ? "AIM is typing" : "Send question");
  send.title = value ? "AIM is typing" : "Send question";
}
function fallback(question) {
  const records = retrieve(question, bundle, topic).slice(0, 1);
  if (!records.length)
    return {
      status: "insufficient_information",
      answer:
        "That detail isn't included here yet. Try asking about Akshay's experience, projects or technical skills.",
      sources: [],
      suggestedQuestions: topicQuestions(""),
      responseType: "fallback",
    };
  const summary = records[0].summary;
  return {
    status: "answered",
    answer:
      "Here is some relevant background from Akshay's portfolio:\n\n" + summary,
    sources: recordSources(records, bundle),
    suggestedQuestions: topicQuestions(records[0].id),
    responseType: "fallback",
    topic: records[0].id,
  };
}
async function request(path, body) {
  const r = await fetch("/api/" + path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(22000),
  });
  let value;
  try {
    value = await r.json();
  } catch {
    throw Error(
      "Unable to connect right now. You can still explore the portfolio.",
    );
  }
  if (!r.ok) {
    if (r.status === 401) verified = false;
    const problem = new Error(
      value.error?.message ||
        "The assistant is temporarily unavailable. Quick questions still work.",
    );
    problem.code = value.error?.code;
    throw problem;
  }
  return value;
}
async function challenge() {
  $("#verification").hidden = false;
  setStatus("Verifying your connection...");
  if (widget !== null) {
    window.turnstile?.reset(widget);
    return;
  }
  if (typeof window.turnstile?.render !== "function") {
    if (verificationPending) return;
    verificationPending = true;
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    } catch {
      verificationPending = false;
      fail(
        "Verification is unavailable. Quick questions and the portfolio still work.",
      );
      return;
    }
    verificationPending = false;
  }
  widget = window.turnstile.render("#turnstile", {
    sitekey: config.turnstileSiteKey,
    action: "portfolio-chat",
    theme: "auto",
    size: "flexible",
    appearance: "interaction-only",
    callback: async (token) => {
      try {
        await request("session", {
          turnstileToken: token,
        });
        verified = true;
        $("#verification").hidden = true;
        setStatus("Verifying your connection...");
        form.requestSubmit();
      } catch (e) {
        fail(e.message, Boolean(quotaFallback(e.code)));
        window.turnstile.reset(widget);
      }
    },
    "error-callback": () =>
      fail(
        "Verification is unavailable. You can still choose a quick question.",
      ),
    "expired-callback": () => {
      verified = false;
    },
  });
}
async function ask(question) {
  if (busy || !bundle) return;
  input.value = question;
  resizeComposer();
  form.requestSubmit();
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy || !bundle) return;
  errors.hidden = true;
  const question = input.value.trim();
  if (!question) {
    fail("Enter a question about Akshay.");
    input.focus();
    return;
  }
  if (question.length > 1000) {
    fail("Please keep your question under 1,000 characters.");
    return;
  }
  const activeLimit =
    quotaNotice && Date.now() < quotaNotice.until
      ? quotaFallback(quotaNotice.code)
      : null;
  const local =
    presetAnswer(question, bundle) ||
    localAnswer(question, bundle, topic, { semantic: config.liveAI }) ||
    activeLimit;
  if (!local && config.liveAI && config.turnstileSiteKey && !verified) {
    await challenge();
    return;
  }
  const epoch = generation;
  append("user", question);
  input.value = "";
  $("#character-count").hidden = true;
  setBusy(true);
  setStatus(
    local
      ? "Finding a quick answer..."
      : config.liveAI
        ? "AIM is typing..."
        : "Finding approved portfolio information...",
  );
  try {
    let answer = local;
    if (!answer)
      answer = config.liveAI
        ? await request("chat", {
            message: question,
            requestId: crypto.randomUUID(),
          })
        : fallback(question);
    if (epoch !== generation) return;
    if (
      typeof answer.answer !== "string" ||
      answer.answer.length > 12000 ||
      !Array.isArray(answer.sources)
    )
      throw Error(
        "The answer could not be displayed safely. Try a quick question.",
      );
    append("assistant", answer.answer, answer);
    topic = answer.topic || topic;
    setStatus(
      answer.responseType === "generated"
        ? "Answer complete. Check the sources for details."
        : "Answered from Akshay's portfolio.",
    );
  } catch (e) {
    if (epoch !== generation) return;
    const limited = quotaFallback(e.code);
    if (limited) {
      quotaNotice = { code: e.code, until: quotaCooldown(e.code) };
      append("assistant", limited.answer, limited);
      setStatus(
        "Quick questions are still available. You can also email Akshay.",
      );
    } else {
      input.value = question;
      fail(
        e.name === "TimeoutError"
          ? "The AI answer took too long. Your question is still in the composer."
          : e.message,
      );
    }
  } finally {
    if (epoch === generation) setBusy(false);
  }
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    form.requestSubmit();
  }
});
input.addEventListener("input", () => {
  resizeComposer();
  const count = $("#character-count");
  count.hidden = input.value.length < 800;
  count.textContent = `${input.value.length}/1000`;
});
$("#suggestions").addEventListener("click", (e) => {
  const button = e.target.closest("[data-question]");
  if (button) ask(button.dataset.question);
});
$("#chat-reset").addEventListener("click", async () => {
  if (busy) {
    setStatus(
      "Wait for the current answer before starting a new conversation.",
    );
    return;
  }
  if (verified) {
    try {
      await request("reset", {});
    } catch {
      verified = false;
    }
  }
  generation++;
  topic = "";
  thread.replaceChildren();
  thread.hidden = true;
  $("#chat-toolbar").hidden = true;
  document.body.classList.remove("has-conversation");
  errors.hidden = true;
  input.value = "";
  resizeComposer();
  $("#verification").hidden = true;
  setStatus("New conversation. Quick questions are ready.");
  input.focus();
});
try {
  const [knowledge, settings] = await Promise.all([
    fetch("/chat/knowledge.json").then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    }),
    fetch("/chat/config.json")
      .then((r) => r.json())
      .catch(() => config),
  ]);
  bundle = knowledge;
  config = settings;
  if (config.liveAI && config.turnstileSiteKey) {
    try {
      const health = await fetch("/api/status").then((r) => r.json());
      config.liveAI = health.liveAI === true;
      verified = config.liveAI && health.sessionVerified === true;
    } catch {
      config.liveAI = false;
    }
  } else config.liveAI = false;
  setStatus("");
} catch {
  fail(
    "Chat information could not load. Please explore the portfolio using the navigation.",
  );
  send.disabled = true;
}
