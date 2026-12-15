"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { sendEmail } from "@/lib/email";
import { renderEmail } from "@/lib/donor-emails";
import { newsletterToken, unsubscribeToken } from "@/lib/email-links";
import { richTextToPlain, sanitizeRichText } from "@/lib/content/sanitize";
import { safeHref } from "@/lib/content/fields";
import { segmentInfo, segmentRecipients, type Recipient } from "@/lib/admin/segments";
import { siteUrl } from "@/lib/site-url";

export interface Compose {
  segment: string;
  subject: string;
  preheader: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaHref: string;
  template?: string | null;
}

export interface SendResult {
  ok: boolean;
  message: string;
}

const firstName = (n: string | null) => (n ? n.trim().split(/\s+/)[0] : "");
const personalize = (s: string, r: Recipient) => s.replace(/\{\{\s*first_name\s*\}\}/g, firstName(r.name) || "friend");

function validate(c: Compose) {
  if (!c.subject.trim() || c.subject.length > 150) return "Add a subject (up to 150 characters).";
  if (!c.heading.trim()) return "Add a heading.";
  if (!richTextToPlain(c.bodyHtml)) return "Write the message.";
  if (c.ctaHref && !safeHref(c.ctaHref)) return "The button link must start with https://, / or mailto:.";
  return null;
}

function build(c: Compose, r: Recipient, base: string, unsubscribe: string | null, key: string) {
  const html = sanitizeRichText(personalize(c.bodyHtml, r));
  const href = safeHref(c.ctaHref);
  return renderEmail(
    r.email,
    personalize(c.subject, r),
    {
      heading: personalize(c.heading, r),
      preheader: c.preheader ? personalize(c.preheader, r) : undefined,
      paragraphs: [],
      bodyHtml: html,
      bodyText: richTextToPlain(html),
      cta: c.ctaLabel && href ? { label: c.ctaLabel, href: href.startsWith("/") ? `${base}${href}` : href } : undefined,
      unsubscribe: unsubscribe ?? undefined,
    },
    key,
  );
}

/** Count of recipients for the confirmation step. */
export async function countSegment(segment: string) {
  await assertStaff("comms.send");
  return (await segmentRecipients(segment)).length;
}

/** Send a preview to yourself. */
export async function sendTest(json: string): Promise<SendResult> {
  const staff = await assertStaff("comms.send");
  const c = JSON.parse(json) as Compose;
  const err = validate(c);
  if (err) return { ok: false, message: err };
  const base = await siteUrl();
  const me: Recipient = { email: staff.email, name: staff.name, profileId: null };
  const ok = await sendEmail({ ...build({ ...c, subject: `[Test] ${c.subject}` }, me, base, null, `test-${randomUUID()}`), log: { category: "admin", template: "test", sentBy: staff.id } });
  return ok ? { ok: true, message: `Test sent to ${staff.email}.` } : { ok: false, message: "Couldn’t send — check the email settings (SMTP or Resend)." };
}

/**
 * Bulk send to a consenting segment. Each recipient gets an individual email
 * (with their own unsubscribe link for marketing lists); every send is logged
 * in email_log. Runs after the response so large lists don't time out the UI.
 */
export async function sendBulk(json: string): Promise<SendResult> {
  const staff = await assertStaff("comms.send");
  const c = JSON.parse(json) as Compose;
  const err = validate(c);
  if (err) return { ok: false, message: err };
  const seg = segmentInfo(c.segment);
  if (!seg) return { ok: false, message: "Choose who to send to." };
  const recipients = await segmentRecipients(c.segment);
  if (!recipients.length) return { ok: false, message: "Nobody in that list has consented to receive this kind of email yet." };
  if (recipients.length > 5000) return { ok: false, message: `That list has ${recipients.length.toLocaleString()} people. Bulk sends are limited to 5,000 per message; use a dedicated email service for larger lists.` };

  const base = await siteUrl();
  const batch = randomUUID();
  const queue = [...recipients];
  after(async () => {
    let sent = 0;
    let failed = 0;
    async function worker() {
      for (let r = queue.shift(); r; r = queue.shift()) {
        let unsubscribe: string | null = null;
        if (seg!.list === "newsletter") unsubscribe = `${base}/unsubscribe?t=${encodeURIComponent(newsletterToken(r.email))}`;
        else if (seg!.list && r.profileId) unsubscribe = `${base}/unsubscribe?t=${encodeURIComponent(unsubscribeToken(r.profileId, seg!.list))}`;
        const ok = await sendEmail({ ...build(c, r, base, unsubscribe, `bulk-${batch}-${r.email}`), log: { category: seg!.category, template: c.template ?? "bulk", sentBy: staff.id } });
        if (ok) sent++;
        else failed++;
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker));
    await audit(staff, { action: "comms.bulk_complete", entity: "email", entityId: batch, summary: `“${c.subject}” to ${seg!.label}: ${sent} sent, ${failed} failed` });
  });
  await audit(staff, { action: "comms.bulk", entity: "email", entityId: batch, summary: `Started sending “${c.subject}” to ${recipients.length} recipient(s) (${seg.label})` });
  return { ok: true, message: `Sending to ${recipients.length.toLocaleString()} recipient(s). Progress appears in the history below as messages go out.` };
}
