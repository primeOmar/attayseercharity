import "server-only";
import { revalidateTag } from "next/cache";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { listTransactions, txMeta, type PaystackTx } from "@/lib/paystack";
import { redactEmails } from "@/lib/redact";
import { PROJECTS_TAG } from "@/lib/campaigns";
import { defaultLocale, isLocale, type Locale } from "@/i18n/config";

/**
 * The `donations` table is a verified copy of Paystack's records. Rows are
 * written only from: signed webhooks, the thank-you page's API verification,
 * and admin reconciliation (which re-reads Paystack). There is deliberately no
 * way to create or mark a donation successful by hand.
 */

export type DonationStatus = "pending" | "successful" | "failed" | "cancelled" | "refunded";

export function mapStatus(paystack: string): DonationStatus {
  switch (paystack) {
    case "success":
      return "successful";
    case "failed":
      return "failed";
    case "abandoned":
      return "cancelled";
    case "reversed":
      return "refunded";
    default:
      return "pending"; // ongoing, pending, processing, queued
  }
}

function toRow(tx: PaystackTx) {
  const m = txMeta(tx.metadata as never) as Record<string, unknown>;
  const email = (tx.customer?.email ?? "").toLowerCase();
  const name =
    (typeof m.donor_name === "string" && m.donor_name) ||
    [tx.customer?.first_name, tx.customer?.last_name].filter(Boolean).join(" ") ||
    null;
  const plan = tx.plan as { plan_code?: string } | string | null | undefined;
  const hasPlan = Boolean(tx.plan_object?.plan_code || (typeof plan === "string" ? plan : plan?.plan_code));
  const paidAt = tx.paid_at ?? tx.paidAt ?? null;
  return {
    provider: "paystack",
    reference: tx.reference,
    provider_id: tx.id ? String(tx.id) : null,
    email,
    donor_name: name,
    amount: Number(tx.amount ?? 0) / 100,
    currency: tx.currency ?? "KES",
    fees: tx.fees != null ? Number(tx.fees) / 100 : 0,
    pledged_amount: typeof m.pledged_amount === "number" ? m.pledged_amount : null,
    pledged_currency: typeof m.pledged_currency === "string" ? m.pledged_currency : null,
    channel: tx.channel ?? tx.authorization?.channel ?? null,
    country: tx.authorization?.country_code ?? null,
    campaign: typeof m.designation === "string" && m.designation ? m.designation : "general",
    type: m.frequency === "monthly" || hasPlan ? "monthly" : "one_time",
    status: mapStatus(tx.status),
    anonymous: m.anonymous === true || m.anonymous === "true",
    subscription_code: tx.subscription?.subscription_code ?? null,
    paid_at: paidAt,
    verified_at: new Date().toISOString(),
    metadata: m,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Insert or update one Paystack transaction (idempotent on provider+reference).
 * A refunded record never goes back to "successful", even if an older event
 * arrives late.
 */
export async function recordTransaction(tx: PaystackTx) {
  if (!supabaseConfigured() || !tx?.reference || !tx.customer?.email) return null;
  const db = createSupabaseAdmin();
  const row = toRow(tx);

  const { data: existing } = await db.from("donations").select("id, status, refunded_amount").eq("provider", "paystack").eq("reference", row.reference).maybeSingle();
  if (existing?.status === "refunded" && row.status !== "refunded") {
    row.status = "refunded";
  }

  const { data: profile } = await db.from("profiles").select("id").eq("email", row.email).maybeSingle();
  const { data, error } = await db
    .from("donations")
    .upsert({ ...row, profile_id: profile?.id ?? null }, { onConflict: "provider,reference" })
    .select("id, status")
    .single();
  if (error) {
    console.error("[donations] upsert failed:", redactEmails(error.message));
    return null;
  }
  try {
    revalidateTag(PROJECTS_TAG, "max"); // campaign progress bars
  } catch {
    /* outside a request scope */
  }
  return data;
}

/** Mark a refund reported by Paystack (refund.processed / reversed transactions). */
export async function recordRefund(reference: string, amountSubunits: number | null) {
  if (!supabaseConfigured()) return;
  const db = createSupabaseAdmin();
  const { data } = await db.from("donations").select("id, amount, refunded_amount").eq("provider", "paystack").eq("reference", reference).maybeSingle();
  if (!data) return;
  const refunded = Math.min(Number(data.amount), Number(data.refunded_amount) + (amountSubunits ? amountSubunits / 100 : Number(data.amount)));
  await db
    .from("donations")
    .update({ refunded_amount: refunded, status: "refunded", updated_at: new Date().toISOString() })
    .eq("id", data.id);
}

/**
 * Re-read Paystack for a date range and upsert every transaction. Returns how
 * many were checked. Used by the "Sync with Paystack" button and nightly cron.
 */
export async function reconcile({ from, to, maxPages = 10 }: { from?: string; to?: string; maxPages?: number }) {
  let checked = 0;
  let saved = 0;
  for (let page = 1; page <= maxPages; page++) {
    const txs = await listTransactions({ from, to, page, perPage: 100 });
    for (const tx of txs) {
      checked++;
      if (await recordTransaction(tx)) saved++;
    }
    if (txs.length < 100) break;
  }
  return { checked, saved };
}

/**
 * The language a donor gave in (stored as metadata.locale at checkout), for
 * emails that Paystack triggers without our metadata (subscriptions, reminders).
 */
export async function donorLocale(email: string | null | undefined): Promise<Locale> {
  if (!email || !supabaseConfigured()) return defaultLocale;
  try {
    const { data } = await createSupabaseAdmin()
      .from("donations")
      .select("metadata")
      .eq("email", email.toLowerCase())
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    const locale = (data?.metadata as { locale?: unknown } | null)?.locale;
    return isLocale(locale) ? locale : defaultLocale;
  } catch {
    return defaultLocale;
  }
}
