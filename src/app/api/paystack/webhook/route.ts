import { createHash } from "node:crypto";
import { after } from "next/server";
import { getCampaigns } from "@/lib/campaigns";
import { getPrograms } from "@/lib/content/public";
import { donorLocale, recordRefund, recordTransaction } from "@/lib/donations";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";
import { automationOn, teamNotifyEmail } from "@/lib/automations";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import type { PaystackTx } from "@/lib/paystack";
import { sendEmail } from "@/lib/email";
import { redactEmails } from "@/lib/redact";
import { donorEmails, formatDate, formatMoney } from "@/lib/donor-emails";
import { fetchSubscription, manageLink, validWebhookSignature, type Subscription } from "@/lib/paystack";

/**
 * Paystack webhook — set this URL in Paystack Dashboard → Settings → API Keys & Webhooks:
 *   https://<your-domain>/api/paystack/webhook
 *
 * Every event is authenticated with the `x-paystack-signature` HMAC before use.
 * We acknowledge immediately and send donor emails afterwards (`after`), so
 * Paystack never times out. Emails carry idempotency keys, so Paystack's
 * retries can't send duplicates. Paystack's dashboard stays the system of record.
 *
 * Events handled:
 *   charge.success          one-time thanks · monthly renewal thanks · team notice
 *   subscription.create     monthly welcome + "Manage my gift" link
 *   invoice.create          reminder ~3 days before each monthly charge
 *   invoice.payment_failed  "update your card"
 *   subscription.not_renew / subscription.disable   "your monthly gift has stopped"
 *   refund.processed        marks the donation refunded
 *
 * Every delivery is stored in webhook_events (admin → Payments → Webhooks).
 * A repeat delivery of the same body is acknowledged and ignored.
 */

type Data = Record<string, unknown>;
interface Customer {
  email?: string;
  first_name?: string | null;
}
interface Meta {
  donor_name?: string;
  frequency?: string;
  designation?: string;
  pledged_amount?: number;
  pledged_currency?: string;
  /** Site language at checkout; donor emails are sent in it. */
  locale?: string;
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!validWebhookSignature(raw, request.headers.get("x-paystack-signature"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  let event: { event?: string; data?: Data };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Bad payload", { status: 400 });
  }

  console.info(`[paystack] ${event.event}`, {
    reference: event.data?.reference,
    subscription: event.data?.subscription_code ?? (event.data?.subscription as Data | undefined)?.subscription_code,
  });

  // Log the delivery; a duplicate body means Paystack is retrying something we already handled.
  let logId: number | null = null;
  if (supabaseConfigured()) {
    const { data: logged, error } = await createSupabaseAdmin()
      .from("webhook_events")
      .insert({
        provider: "paystack",
        event: event.event ?? "unknown",
        reference: typeof event.data?.reference === "string" ? event.data.reference : null,
        dedupe_key: createHash("sha256").update(raw).digest("hex"),
        payload: event,
      })
      .select("id")
      .single();
    if (error?.code === "23505") return new Response(null, { status: 200 });
    if (error) console.error("[paystack] webhook log failed:", error.message);
    logId = (logged?.id as number | undefined) ?? null;
  }

  after(async () => {
    let failure: string | null = null;
    try {
      await handle(event.event ?? "", event.data ?? {});
    } catch (err) {
      failure = redactEmails(String(err)).slice(0, 500);
      console.error("[paystack] handler failed", failure);
    }
    if (logId) {
      await createSupabaseAdmin().from("webhook_events").update({ processed_at: new Date().toISOString(), error: failure }).eq("id", logId);
    }
  });

  // Acknowledge quickly; Paystack retries non-2xx responses.
  return new Response(null, { status: 200 });
}

/* ---------------------------------------------------------------- */

const destinationOf = async (slug?: string, locale: Locale = defaultLocale) =>
  [...(await getPrograms(locale)), ...(await getCampaigns(locale))].find((c) => c.slug === slug)?.title ??
  (locale === "ar" ? "حيث تشتد الحاجة" : "where it’s needed most");

/** Paystack sends metadata as an object, or as "" / a JSON string. */
function meta(d: Data): Meta {
  const m = d.metadata;
  if (m && typeof m === "object") return m as Meta;
  if (typeof m === "string" && m.trim().startsWith("{")) {
    try {
      return JSON.parse(m) as Meta;
    } catch {
      /* ignore */
    }
  }
  return {};
}

function amountLabel(d: Data, m: Meta, locale: Locale = defaultLocale) {
  const charged = formatMoney(Number(d.amount ?? 0), String(d.currency ?? "KES"), locale);
  if (!(m.pledged_currency === "USD" && m.pledged_amount)) return charged;
  const pledged = formatMoney(m.pledged_amount * 100, "USD", locale);
  return locale === "ar" ? `${pledged} (خُصم ما يعادله: ${charged})` : `${pledged} (charged as ${charged})`;
}

const subAmount = (s: Subscription, locale: Locale = defaultLocale) => formatMoney(s.amount ?? s.plan.amount, s.plan.currency, locale);
const subCode = (d: Data) =>
  String(d.subscription_code ?? (d.subscription as Data | undefined)?.subscription_code ?? "");

async function handle(type: string, d: Data) {
  switch (type) {
    case "charge.success": {
      const m = meta(d);
      const customer = (d.customer ?? {}) as Customer;
      const reference = String(d.reference ?? "");
      if (!customer.email || !reference) return;
      await recordTransaction(d as unknown as PaystackTx);
      // Renewals carry no checkout metadata: fall back to the donor's last gift.
      const locale = isLocale(m.locale) ? m.locale : await donorLocale(customer.email);
      const amount = amountLabel(d, m, locale);
      const plan = d.plan as Data | string | undefined;
      const hasPlan = Boolean(plan && (typeof plan === "string" ? plan : plan.plan_code));
      // Our checkout references start with ATD-; Paystack generates renewal references.
      const firstPayment = reference.startsWith("ATD-");
      const name = m.donor_name ?? customer.first_name;

      const thanks = await automationOn("donationThanks");
      if (thanks && firstPayment && m.frequency !== "monthly") {
        await sendEmail(donorEmails.oneTimeThanks({ to: customer.email, name, amount, destination: await destinationOf(m.designation, locale), reference, locale }));
      } else if (thanks && !firstPayment && hasPlan) {
        await sendEmail(donorEmails.monthlyThanks({ to: customer.email, name, amount, reference, locale }));
      }
      // (First monthly payment: the welcome email comes from subscription.create.)

      const team = await teamNotifyEmail();
      if (team && (await automationOn("teamGiftNotice"))) {
        await sendEmail(
          donorEmails.teamNotice({
            to: team,
            amount: amountLabel(d, m),
            donor: name ? `${name} <${customer.email}>` : customer.email,
            locale,
            kind: firstPayment ? (m.frequency === "monthly" ? "monthly (first)" : "one-time") : "monthly renewal",
            destination: await destinationOf(m.designation),
            reference,
          }),
        );
      }
      return;
    }

    case "subscription.create": {
      const code = subCode(d);
      if (!code) return;
      const sub = await fetchSubscription(code);
      const locale = await donorLocale(sub.customer.email);
      await sendEmail(
        donorEmails.monthlyWelcome({
          to: sub.customer.email,
          name: sub.customer.first_name,
          amount: subAmount(sub, locale),
          nextDate: formatDate(sub.next_payment_date, locale),
          manageLink: await manageLink(code),
          code,
          locale,
        }),
      );
      return;
    }

    case "invoice.create": {
      const code = subCode(d);
      if (!code || !(await automationOn("monthlyReminder"))) return;
      const sub = await fetchSubscription(code);
      if (sub.status !== "active") return;
      const locale = await donorLocale(sub.customer.email);
      await sendEmail(
        donorEmails.monthlyReminder({
          to: sub.customer.email,
          name: sub.customer.first_name,
          amount: subAmount(sub, locale),
          date: formatDate(sub.next_payment_date, locale),
          manageLink: await manageLink(code),
          code,
          locale,
        }),
      );
      return;
    }

    case "invoice.payment_failed": {
      const code = subCode(d);
      if (!code || !(await automationOn("donationFailed"))) return;
      const sub = await fetchSubscription(code);
      const locale = await donorLocale(sub.customer.email);
      await sendEmail(
        donorEmails.paymentFailed({
          to: sub.customer.email,
          name: sub.customer.first_name,
          amount: subAmount(sub, locale),
          locale,
          manageLink: await manageLink(code),
          key: `${code}-${String(d.invoice_code ?? sub.next_payment_date ?? "")}`,
        }),
      );
      return;
    }

    case "refund.processed": {
      const ref = String((d.transaction as Data | undefined)?.reference ?? d.transaction_reference ?? "");
      if (ref) await recordRefund(ref, Number(d.amount ?? 0) || null);
      return;
    }

    case "subscription.not_renew":
    case "subscription.disable": {
      const code = subCode(d);
      if (!code) return;
      const sub = await fetchSubscription(code);
      const locale = await donorLocale(sub.customer.email);
      await sendEmail(
        donorEmails.monthlyStopped({ to: sub.customer.email, name: sub.customer.first_name, amount: subAmount(sub, locale), code, locale }),
      );
      return;
    }
  }
}
