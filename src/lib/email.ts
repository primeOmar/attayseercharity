import "server-only";
import { redactEmails } from "@/lib/redact";

/**
 * Transactional email via Resend (https://resend.com/docs/api-reference/emails/send-email).
 * No SDK — one fetch. If RESEND_API_KEY is missing, emails are logged and skipped,
 * so donations never fail because of email.
 */

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** De-duplicates sends for 24h (Paystack retries webhooks). */
  idempotencyKey?: string;
  replyTo?: string;
  /** Extra headers, e.g. List-Unsubscribe for marketing mail. */
  headers?: Record<string, string>;
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(email: Email): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM ?? "Attayseer Development Foundation <onboarding@resend.dev>";
  if (!key) {
    console.info(`[email] skipped (RESEND_API_KEY not set): "${email.subject}"`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(email.idempotencyKey ? { "Idempotency-Key": email.idempotencyKey.slice(0, 256) } : {}),
      },
      body: JSON.stringify({
        from,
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
