import { after } from "next/server";
import { causes } from "@/content/home";
import { getCampaigns } from "@/lib/campaigns";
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

  after(() => handle(event.event ?? "", event.data ?? {}).catch((err) => console.error("[paystack] handler failed", redactEmails(String(err)))));

  // Acknowledge quickly; Paystack retries non-2xx responses.
  return new Response(null, { status: 200 });
}

/* ---------------------------------------------------------------- */

const destinationOf = async (slug?: string) =>
  [...causes, ...(await getCampaigns())].find((c) => c.slug === slug)?.title ?? "where it’s needed most";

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

function amountLabel(d: Data, m: Meta) {
  const charged = formatMoney(Number(d.amount ?? 0), String(d.currency ?? "KES"));
  return m.pledged_currency === "USD" && m.pledged_amount
    ? `${formatMoney(m.pledged_amount * 100, "USD")} (charged as ${charged})`
    : charged;
}

const subAmount = (s: Subscription) => formatMoney(s.amount ?? s.plan.amount, s.plan.currency);
const subCode = (d: Data) =>
  String(d.subscription_code ?? (d.subscription as Data | undefined)?.subscription_code ?? "");

async function handle(type: string, d: Data) {
  switch (type) {
    case "charge.success": {
      const m = meta(d);
      const customer = (d.customer ?? {}) as Customer;
      const reference = String(d.reference ?? "");
      if (!customer.email || !reference) return;
      const amount = amountLabel(d, m);
      const plan = d.plan as Data | string | undefined;
      const hasPlan = Boolean(plan && (typeof plan === "string" ? plan : plan.plan_code));
      // Our checkout references start with ATD-; Paystack generates renewal references.
      const firstPayment = reference.startsWith("ATD-");
      const name = m.donor_name ?? customer.first_name;

      if (firstPayment && m.frequency !== "monthly") {
        await sendEmail(donorEmails.oneTimeThanks({ to: customer.email, name, amount, destination: await destinationOf(m.designation), reference }));
      } else if (!firstPayment && hasPlan) {
        await sendEmail(donorEmails.monthlyThanks({ to: customer.email, name, amount, reference }));
      }
      // (First monthly payment: the welcome email comes from subscription.create.)

      const team = process.env.GIFT_NOTIFY_EMAIL;
      if (team) {
        await sendEmail(
          donorEmails.teamNotice({
            to: team,
            amount,
            donor: name ? `${name} <${customer.email}>` : customer.email,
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
      await sendEmail(
        donorEmails.monthlyWelcome({
          to: sub.customer.email,
          name: sub.customer.first_name,
          amount: subAmount(sub),
          nextDate: formatDate(sub.next_payment_date),
          manageLink: await manageLink(code),
          code,
        }),
      );
      return;
    }

    case "invoice.create": {
      const code = subCode(d);
      if (!code) return;
      const sub = await fetchSubscription(code);
      if (sub.status !== "active") return;
      await sendEmail(
        donorEmails.monthlyReminder({
          to: sub.customer.email,
          name: sub.customer.first_name,
          amount: subAmount(sub),
          date: formatDate(sub.next_payment_date),
          manageLink: await manageLink(code),
          code,
        }),
      );
      return;
    }

    case "invoice.payment_failed": {
      const code = subCode(d);
      if (!code) return;
      const sub = await fetchSubscription(code);
      await sendEmail(
        donorEmails.paymentFailed({
          to: sub.customer.email,
          name: sub.customer.first_name,
          amount: subAmount(sub),
          manageLink: await manageLink(code),
          key: `${code}-${String(d.invoice_code ?? sub.next_payment_date ?? "")}`,
        }),
      );
      return;
    }

    case "subscription.not_renew":
    case "subscription.disable": {
      const code = subCode(d);
      if (!code) return;
      const sub = await fetchSubscription(code);
      await sendEmail(
        donorEmails.monthlyStopped({ to: sub.customer.email, name: sub.customer.first_name, amount: subAmount(sub), code }),
      );
      return;
    }
  }
}
