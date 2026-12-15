import "server-only";
import { createHash } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { redactEmails } from "@/lib/redact";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";

/**
 * Transactional email. Two providers, picked by which settings exist:
 *   1. SMTP via Nodemailer (SMTP_HOST/SMTP_USER/SMTP_PASS) — e.g. a Gmail app password, Brevo.
 *   2. Resend's HTTP API (RESEND_API_KEY).
 * With neither, emails are logged and skipped, so donations never fail because of email.
 */

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** De-duplicates sends (Paystack retries webhooks). */
  idempotencyKey?: string;
  replyTo?: string;
  /** Extra headers, e.g. List-Unsubscribe for marketing mail. */
  headers?: Record<string, string>;
  /** Written to the email log (communication history in the admin). */
  log?: { category: EmailCategory; template?: string; sentBy?: string | null };
}

export type EmailCategory = "transactional" | "account" | "marketing" | "admin" | "volunteer" | "event";

const smtpConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export function emailConfigured() {
  return smtpConfigured() || Boolean(process.env.RESEND_API_KEY);
}

function fromAddress() {
  if (process.env.EMAIL_FROM) return process.env.EMAIL_FROM;
  // Gmail rewrites any other sender to the signed-in account, so default to it.
  if (smtpConfigured()) return `Attayseer Development Foundation <${process.env.SMTP_USER}>`;
  return "Attayseer Development Foundation <onboarding@resend.dev>";
}

const senderDomain = () => fromAddress().match(/@([^>\s]+)/)?.[1] ?? "attayseer.org";

export async function sendEmail(email: Email): Promise<boolean> {
  let ok = false;
  let provider: string | null = null;
  if (smtpConfigured()) {
    provider = "smtp";
    ok = await sendViaSmtp(email);
  } else if (process.env.RESEND_API_KEY) {
    provider = "resend";
    ok = await sendViaResend(email, process.env.RESEND_API_KEY);
  } else {
    console.info(`[email] skipped (no SMTP_* or RESEND_API_KEY set): "${email.subject}"`);
  }
  await logEmail(email, provider ? (ok ? "sent" : "failed") : "skipped", provider);
  return ok;
}

/** Communication history. Never throws — logging must not break sending. */
async function logEmail(email: Email, status: "sent" | "failed" | "skipped", provider: string | null) {
  if (!supabaseConfigured()) return;
  try {
    const { error } = await createSupabaseAdmin()
      .from("email_log")
      .insert({
        to_email: email.to.toLowerCase(),
        subject: email.subject.slice(0, 300),
        category: email.log?.category ?? "transactional",
        template: email.log?.template ?? null,
        status,
        provider,
        sent_by: email.log?.sentBy ?? null,
      });
    if (error) console.error("[email] log failed:", error.message);
  } catch (err) {
    console.error("[email] log failed", err instanceof Error ? err.message : err);
  }
}

// ── SMTP (Nodemailer) ────────────────────────────────────────────────────────

let transporter: Transporter | undefined; // reused while the server instance is warm

function smtp() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 465 = TLS from the start; 587 upgrades with STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transporter;
}

async function sendViaSmtp(email: Email): Promise<boolean> {
  try {
    await smtp().sendMail({
      from: fromAddress(),
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      replyTo: email.replyTo,
      headers: email.headers,
      // SMTP has no idempotency keys. A stable Message-ID lets Gmail and most
      // inboxes drop a duplicate if a retried webhook sends the same email twice.
      ...(email.idempotencyKey
        ? { messageId: `<${createHash("sha256").update(email.idempotencyKey).digest("hex").slice(0, 32)}@${senderDomain()}>` }
        : {}),
    });
    return true;
  } catch (err) {
    // SMTP errors can echo addresses; never log them.
    console.error("[email] SMTP send failed:", redactEmails(String(err)).slice(0, 300));
    return false;
  }
}

// ── Resend (https://resend.com/docs/api-reference/emails/send-email) ────────

async function sendViaResend(email: Email, key: string): Promise<boolean> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(email.idempotencyKey ? { "Idempotency-Key": email.idempotencyKey.slice(0, 256) } : {}),
      },
      body: JSON.stringify({
        from: fromAddress(),
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        ...(email.headers ? { headers: email.headers } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // Resend errors can echo the recipient; never log addresses.
      console.error(`[email] Resend ${res.status}: ${redactEmails((await res.text()).slice(0, 300))}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] send failed", redactEmails(String(err)));
    return false;
  }
}
