const form = document.querySelector("#recommend-form");
const text = document.querySelector("#rec-text"),
  count = document.querySelector("#rec-count"),
  status = document.querySelector("#rec-status"),
  button = document.querySelector("#rec-submit");
let token = "",
  widget,
  ready = false,
  pending = false;
const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
function message(value, error = false) {
  status.textContent = value;
  status.dataset.error = String(error);
}
text.addEventListener("input", () => {
  count.textContent = text.value.length.toLocaleString("en-US") + " / 3,000";
});
function reset() {
  token = "";
  if (widget !== undefined && typeof window.turnstile?.reset === "function")
    window.turnstile.reset(widget);
}
async function setup() {
  if (ready) return;
  if (local)
    throw Error(
      "This is a local preview. Submissions are available on the live website; your text has not been sent.",
    );
  const response = await fetch("/chat/config.json", { cache: "no-store" });
  if (!response.ok)
    throw Error("Verification could not load. Please try again.");
  const config = await response.json();
  if (!config.turnstileSiteKey)
    throw Error(
      "Submissions are not connected yet. Please try again later or email Akshay.",
    );
  if (typeof window.turnstile?.render !== "function")
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      const timeout = setTimeout(
        () => reject(Error("Verification took too long. Please try again.")),
        12000,
      );
      script.onload = () => {
        clearTimeout(timeout);
        resolve();
      };
      script.onerror = () => {
        clearTimeout(timeout);
        reject(
          Error(
            "Verification could not load. Please check your connection and try again.",
          ),
        );
      };
      document.head.append(script);
    });
  widget = window.turnstile.render("#recommend-verification", {
    sitekey: config.turnstileSiteKey,
    action: "portfolio-recommendation",
    appearance: "interaction-only",
    theme: document.documentElement.dataset.theme || "auto",
    callback: (value) => {
      token = value;
      if (pending) {
        pending = false;
        form.requestSubmit();
      }
    },
    "expired-callback": () => {
      token = "";
    },
    "error-callback": () => {
      token = "";
      pending = false;
      message("Verification could not complete. Please try again.", true);
    },
  });
  ready = true;
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const fields = new FormData(form);
  if (String(fields.get("website") || "")) {
    message("Please try again.", true);
    return;
  }
  if (!token) {
    pending = true;
    message("Preparing your submission...");
    try {
      await setup();
      if (!token) message("Please complete verification below to submit.");
    } catch (e) {
      pending = false;
      message(e.message, true);
    }
    return;
  }
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  message("Sending your recommendation...");
  try {
    const response = await fetch("/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fields.get("name"),
        role: fields.get("role"),
        company: fields.get("company"),
        linkedin: fields.get("linkedin"),
        recommendation: fields.get("recommendation"),
        website: "",
        turnstileToken: token,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok || result.status !== "received")
      throw Error(
        result.error?.message ||
          "Your recommendation could not be sent. Please try again.",
      );
    form.hidden = true;
    const success = document.querySelector("#rec-success");
    success.hidden = false;
    success.focus();
    form.reset();
    token = "";
  } catch (e) {
    message(
      e.name === "TimeoutError" || e.name === "AbortError"
        ? "The request timed out. Your text is still here. Please try again."
        : e.message ||
            "Could not connect. Your text is still here. Please try again.",
      true,
    );
    reset();
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
});
