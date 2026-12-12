import { signReviewToken } from "./review.ts";
type Env = Record<string, any>;
export const notificationSchema = `CREATE TABLE IF NOT EXISTS recommendation_email (
 recommendation_id TEXT PRIMARY KEY REFERENCES recommendations(id) ON DELETE CASCADE,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','sent')),
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt INTEGER NOT NULL DEFAULT 0,
 lease_until INTEGER NOT NULL DEFAULT 0,
 sent_at INTEGER,
 last_code TEXT
);
CREATE INDEX IF NOT EXISTS recommendation_email_due ON recommendation_email(state,next_attempt);`;
export async function notificationMessage(
  row: {
    id: string;
    name: string;
    role: string;
    company: string;
    recommendation: string;
    linkedin: string;
  },
  env: Env,
) {
  const token = await signReviewToken(env.SESSION_SIGNING_SECRET, row.id);
  const reviewURL =
    "https://akshayvijaykhanna.dev/review#token=" + encodeURIComponent(token);
  const escape = (value: string) =>
    value.replace(
      /[&<>"']/g,
      (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[character] || character,
    );
  return {
    from: env.NOTIFICATION_FROM,
    to: env.NOTIFICATION_TO,
    subject: "New portfolio recommendation to review",
    text: [
      "A new recommendation is waiting for your review.",
      "",
      "Name: " + row.name,
      "Role: " + row.role,
      "Company: " + (row.company || "Not provided (earlier submission)"),
      "LinkedIn: " + (row.linkedin || "Not provided"),
      "",
      "Recommendation:",
      row.recommendation,
      "",
      "This submission is private and has not been published.",
      "Review and approve or reject:",
      reviewURL,
      "",
      "This private link expires in seven days. Do not forward it. Opening it does not publish anything; you must confirm a decision on the review page.",
      "",
      "Submission ID: " + row.id,
      "",
      "Portfolio: https://akshayvijaykhanna.dev/portfolio",
    ].join("\n"),
    html: `<h2>A new recommendation is ready to review</h2><p><strong>Name:</strong> ${escape(row.name)}<br><strong>Role:</strong> ${escape(row.role)}<br><strong>Company:</strong> ${escape(row.company || "Not provided (earlier submission)")}<br><strong>LinkedIn:</strong> ${escape(row.linkedin || "Not provided")}</p><div style="white-space:pre-wrap">${escape(row.recommendation)}</div><p><a href="${escape(reviewURL)}" style="display:inline-block;padding:14px 22px;background:#c6ef86;color:#101714;border-radius:24px;text-decoration:none;font-weight:bold">Review recommendation</a></p><p>Approve or reject on the review page. Opening the link alone does not publish anything.</p><p>This private link expires in seven days. Do not forward it.</p>`,
  };
}
// At-least-once delivery: an interrupted send may be retried. No submitted text
// or provider response is logged, and recipient/sender never come from the form.
export async function deliverNotifications(
  env: Env,
  onlyId?: string,
  now = Date.now(),
) {
  if (
    !env.RECOMMENDATION_EMAIL ||
    !env.NOTIFICATION_FROM ||
    !env.NOTIFICATION_TO ||
    !env.RECOMMENDATIONS_DB
  )
    return { sent: 0, failed: 0 };
  const db = env.RECOMMENDATIONS_DB as D1Database;
  const rows = await db
    .prepare(
      `SELECT r.id,r.name,r.role,r.company,r.recommendation,r.linkedin FROM recommendations r JOIN recommendation_email e ON r.id=e.recommendation_id
 WHERE r.status='pending' AND e.attempts<8 AND ((e.state='pending' AND e.next_attempt<=?) OR (e.state='sending' AND e.lease_until<?)) ${onlyId ? "AND r.id=?" : ""} ORDER BY r.created_at LIMIT 10`,
    )
    .bind(now, now, ...(onlyId ? [onlyId] : []))
    .all<{
      id: string;
      name: string;
      role: string;
      company: string;
      recommendation: string;
      linkedin: string;
    }>();
  let sent = 0,
    failed = 0;
  for (const row of rows.results || []) {
    const claim = await db
      .prepare(
        `UPDATE recommendation_email SET state='sending',attempts=attempts+1,lease_until=? WHERE recommendation_id=? AND attempts<8 AND ((state='pending' AND next_attempt<=?) OR (state='sending' AND lease_until<?)) RETURNING recommendation_id`,
      )
      .bind(now + 300000, row.id, now, now)
      .first();
    if (!claim) continue;
    try {
      await env.RECOMMENDATION_EMAIL.send(await notificationMessage(row, env));
      await db
        .prepare(
          "UPDATE recommendation_email SET state='sent',sent_at=?,lease_until=0,last_code=NULL WHERE recommendation_id=?",
        )
        .bind(Date.now(), row.id)
        .run();
      sent++;
    } catch {
      await db
        .prepare(
          "UPDATE recommendation_email SET state='pending',next_attempt=?,lease_until=0,last_code='DELIVERY_FAILED' WHERE recommendation_id=?",
        )
        .bind(now + 900000, row.id)
        .run();
      failed++;
    }
  }
  return { sent, failed };
}
export async function maintainNotifications(env: Env) {
  const db = env.RECOMMENDATIONS_DB as D1Database | undefined;
  if (!db) return;
  await db.batch([
    db
      .prepare(
        "DELETE FROM recommendation_email WHERE recommendation_id IN (SELECT id FROM recommendations WHERE status!='approved' AND created_at<?)",
      )
      .bind(Date.now() - 180 * 86400000),
    db
      .prepare(
        "DELETE FROM recommendations WHERE status!='approved' AND created_at<?",
      )
      .bind(Date.now() - 180 * 86400000),
    db
      .prepare(
        "DELETE FROM recommendation_email WHERE state='sent' AND sent_at<?",
      )
      .bind(Date.now() - 30 * 86400000),
  ]);
  await deliverNotifications(env);
}
