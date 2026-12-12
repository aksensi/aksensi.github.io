const status = document.querySelector("#review-status"),
  content = document.querySelector("#review-content"),
  actions = document.querySelector("#review-actions"),
  approve = document.querySelector("#review-approve"),
  reject = document.querySelector("#review-reject");
const token = new URLSearchParams(location.hash.slice(1)).get("token") || "";
history.replaceState(null, "", location.pathname);
let busy = false;
async function request(decision) {
  const response = await fetch("/api/recommendation-review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, decision }),
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = Error(
      result.error?.message ||
        result.message ||
        "The review could not be completed. Please try again.",
    );
    error.alreadyReviewed = result.status === "already_reviewed";
    throw error;
  }
  return result;
}
function linkedin(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      ["linkedin.com", "www.linkedin.com"].includes(url.hostname) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
async function load() {
  if (!token) {
    status.textContent =
      "Open the private review link in your recommendation notification email.";
    return;
  }
  try {
    const result = await request("preview"),
      row = result.recommendation;
    document.querySelector("#review-name").textContent = row.name;
    document.querySelector("#review-role").textContent = row.role;
    const company = document.querySelector("#review-company");
    company.textContent = row.company
      ? "Company: " + row.company
      : "Company not provided (earlier submission)";
    document.querySelector("#review-quote").textContent = row.recommendation;
    document.querySelector("#review-state").textContent =
      row.status === "pending" ? "Awaiting your decision" : row.status;
    const url = linkedin(row.linkedin);
    if (url) {
      const link = document.querySelector("#review-linkedin");
      link.href = url;
      link.hidden = false;
    }
    content.hidden = false;
    actions.hidden = row.status !== "pending";
    status.textContent =
      row.status === "pending"
        ? "Review the recommendation below. Choose Approve and publish, or Reject."
        : "This recommendation has already been reviewed.";
    document.querySelector("#review-result").hidden = row.status !== "approved";
  } catch (error) {
    status.textContent =
      error.message ||
      "Could not load this review. Please reopen the link from your email.";
  }
}
async function decide(decision) {
  if (busy) return;
  busy = true;
  approve.disabled = true;
  reject.disabled = true;
  status.textContent =
    decision === "approve"
      ? "Publishing your approved recommendation..."
      : "Saving your decision...";
  try {
    const result = await request(decision);
    actions.hidden = true;
    document.querySelector("#review-state").textContent = result.status;
    status.textContent = result.message;
    document.querySelector("#review-result").hidden =
      result.status !== "approved";
  } catch (error) {
    status.textContent =
      error.message || "Could not save your decision. Please try again.";
    if (error.alreadyReviewed) await load();
  } finally {
    busy = false;
    approve.disabled = false;
    reject.disabled = false;
  }
}
approve.addEventListener("click", () => decide("approve"));
reject.addEventListener("click", () => decide("reject"));
load();
