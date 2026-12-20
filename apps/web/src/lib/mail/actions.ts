"use server";

/**
 * Stakeholder emails through Twilio SendGrid (v3 Mail Send API). Runs on the server only: the API
 * key comes from the environment (apps/web/.env.local) and never reaches the browser.
 *
 *   SENDGRID_API_KEY=SG.xxxxx              # Twilio SendGrid API key with "Mail Send" permission
 *   MAIL_FROM=you@your-verified-domain.com # a verified sender in SendGrid
 *   MAIL_FROM_NAME=Your name               # optional display name
 */
import { isEmail } from "./suggest";

const SENDGRID_URL = "https://api.sendgrid.com/v3/mail/send";
const LIMITS = { messages: 20, to: 10, cc: 10, subject: 200, text: 20_000, html: 60_000, name: 120 };

export interface MailStatus {
  configured: boolean;
  from: string | null;
  fromName: string | null;
}

export interface OutgoingMessage {
  /** Caller's key for matching results (e.g. the stakeholder role). */
  id: string;
  to: string[];
  subject: string;
  text: string;
  html: string;
}

export interface SendRequest {
  fromName?: string;
  replyTo?: string;
  cc: string[];
  messages: OutgoingMessage[];
}

export interface SendResult {
  id: string;
  ok: boolean;
  error?: string;
}

function config() {
  const key = process.env.SENDGRID_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  return { key: key || null, from: from && isEmail(from) ? from : null, fromName: process.env.MAIL_FROM_NAME?.trim() || null };
}

export async function getMailStatus(): Promise<MailStatus> {
  const c = config();
  return { configured: !!(c.key && c.from), from: c.from, fromName: c.fromName };
}

function clean(list: unknown, max: number, what: string): string[] {
  if (!Array.isArray(list)) throw new Error(`${what} must be a list of addresses.`);
  const out = [...new Set(list.map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
  if (out.length > max) throw new Error(`At most ${max} ${what} addresses per email.`);
  const bad = out.find((e) => !isEmail(e));
  if (bad) throw new Error(`“${bad}” is not a valid email address.`);
  return out;
}

function sendGridError(status: number, body: string): string {
  try {
    const j = JSON.parse(body) as { errors?: { message?: string }[] };
    const msg = j.errors?.map((e) => e.message).filter(Boolean).join("; ");
    if (msg) return status === 403 && /from/i.test(msg) ? `${msg} (MAIL_FROM must be a verified sender in SendGrid).` : msg;
  } catch {
    // not JSON
  }
  return status === 401 ? "SendGrid rejected the API key." : `SendGrid returned ${status}.`;
}

export async function sendStakeholderEmails(req: SendRequest): Promise<{ results: SendResult[] }> {
  const c = config();
  if (!c.key || !c.from) {
    throw new Error("Email isn’t set up. Add SENDGRID_API_KEY and MAIL_FROM to apps/web/.env.local and restart the dev server.");
  }
  if (!Array.isArray(req?.messages) || req.messages.length === 0) throw new Error("No emails to send.");
  if (req.messages.length > LIMITS.messages) throw new Error(`At most ${LIMITS.messages} stakeholder emails at a time.`);
  const cc = clean(req.cc ?? [], LIMITS.cc, "CC");
  const replyTo = req.replyTo?.trim() ? clean([req.replyTo], 1, "reply-to")[0] : undefined;
  const fromName = (req.fromName?.trim() || c.fromName || "").slice(0, LIMITS.name) || undefined;

  const results: SendResult[] = [];
  for (const m of req.messages) {
    const id = String(m.id).slice(0, 64);
    try {
      const to = clean(m.to, LIMITS.to, "To");
      if (!to.length) throw new Error("Add at least one recipient.");
      const subject = String(m.subject ?? "").trim();
      if (!subject) throw new Error("The subject is empty.");
      if (subject.length > LIMITS.subject) throw new Error("The subject is too long.");
      const text = String(m.text ?? "");
      const html = String(m.html ?? "");
      if (!text.trim()) throw new Error("The message is empty.");
      if (text.length > LIMITS.text || html.length > LIMITS.html) throw new Error("The message is too long.");
      // SendGrid rejects an address that appears in both To and CC.
      const ccHere = cc.filter((e) => !to.includes(e));

      const res = await fetch(SENDGRID_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          personalizations: [{ to: to.map((email) => ({ email })), ...(ccHere.length ? { cc: ccHere.map((email) => ({ email })) } : {}) }],
          from: { email: c.from, ...(fromName ? { name: fromName } : {}) },
          ...(replyTo ? { reply_to: { email: replyTo } } : {}),
          subject,
          content: [
            { type: "text/plain", value: text },
            ...(html.trim() ? [{ type: "text/html", value: html }] : []),
          ],
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 202 || res.ok) results.push({ id, ok: true });
      else results.push({ id, ok: false, error: sendGridError(res.status, await res.text()) });
    } catch (e) {
      results.push({ id, ok: false, error: e instanceof Error ? e.message : "Sending failed." });
    }
  }
  return { results };
}
