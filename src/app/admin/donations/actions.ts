"use server";

import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { createRefund, fetchTransactionByReference, paystackConfigured } from "@/lib/paystack";
import { reconcile, recordTransaction } from "@/lib/donations";

/*
 * There is deliberately no action that sets a donation's status by hand.
 * Statuses only ever come from the payment provider (webhook, verification or
 * reconciliation), so every figure in the dashboard is provider-backed.
 */

const view = (id: string, kind: "ok" | "error", msg: string) => redirect(`/admin/donations/view?id=${id}&${kind}=${encodeURIComponent(msg)}`);

/** Ask Paystack for the current state of one transaction and store it. */
export async function reverifyDonation(form: FormData) {
  const staff = await assertStaff("donations.reconcile");
  const id = String(form.get("id") ?? "");
  const db = createSupabaseAdmin();
  const { data: d } = await db.from("donations").select("reference, provider, status").eq("id", id).maybeSingle();
  if (!d) redirect("/admin/donations?error=Not+found");
  if (d.provider !== "paystack" || !paystackConfigured()) view(id, "error", "The payment provider isn’t configured.");
  let message = "";
  try {
    const tx = await fetchTransactionByReference(d.reference as string);
    await recordTransaction(tx);
    const { data: after } = await db.from("donations").select("status").eq("id", id).single();
    message = after?.status === d.status ? `Verified with Paystack: still ${d.status}.` : `Updated from Paystack: ${d.status} → ${after?.status}.`;
    await audit(staff, { action: "donation.reverify", entity: "donations", entityId: id, summary: `Re-verified ${d.reference}: ${message}` });
  } catch (e) {
    view(id, "error", `Paystack check failed: ${e instanceof Error ? e.message : "unknown error"}`);
  }
  view(id, "ok", message);
}

/**
 * Request a (full or partial) refund through Paystack. The donation is only
 * marked refunded when Paystack confirms it (refund.processed webhook or a
 * later re-verify) — never by this action.
 */
export async function refundDonation(form: FormData) {
  const staff = await assertStaff("donations.refund");
  const id = String(form.get("id") ?? "");
  const reason = String(form.get("reason") ?? "").trim();
  const amountRaw = String(form.get("amount") ?? "").replace(/[,\s]/g, "");
  const db = createSupabaseAdmin();
  const { data: d } = await db.from("donations").select("*").eq("id", id).maybeSingle();
  if (!d) redirect("/admin/donations?error=Not+found");
  if (d.status !== "successful" && d.status !== "refunded") view(id, "error", "Only successful payments can be refunded.");
  if (reason.length < 5) view(id, "error", "Give a reason for the refund (at least 5 characters).");
  const remaining = Number(d.amount) - Number(d.refunded_amount);
  const amount = amountRaw ? Number(amountRaw) : remaining;
  if (!(amount > 0) || amount > remaining + 0.001) view(id, "error", `Enter an amount up to ${remaining.toLocaleString()} ${d.currency}.`);
  try {
    const r = await createRefund(d.reference as string, amount < remaining ? Math.round(amount * 100) : undefined, reason);
    await db
      .from("donations")
      .update({ metadata: { ...(d.metadata as object), refund_requests: [...((d.metadata as { refund_requests?: unknown[] })?.refund_requests ?? []), { at: new Date().toISOString(), by: staff.email, amount, reason, provider_status: r.status }] } })
      .eq("id", id);
    await audit(staff, {
      action: "donation.refund_request",
      entity: "donations",
      entityId: id,
      summary: `Requested refund of ${amount} ${d.currency} on ${d.reference} (Paystack: ${r.status}). Reason: ${reason}`,
      before: { status: d.status, refunded_amount: d.refunded_amount },
    });
  } catch (e) {
    await audit(staff, { action: "donation.refund_failed", entity: "donations", entityId: id, summary: `Refund request failed on ${d.reference}: ${e instanceof Error ? e.message : "error"}` });
    view(id, "error", `Paystack refused the refund: ${e instanceof Error ? e.message : "unknown error"}`);
  }
  view(id, "ok", "Refund requested. Paystack will confirm it (usually within minutes to a few days) and the record updates automatically.");
}

/** Pull every transaction in a date range from Paystack and upsert it. */
export async function syncWithProvider(form: FormData) {
  const staff = await assertStaff("donations.reconcile");
  const back = String(form.get("back") ?? "/admin/payments");
  const days = Math.min(366, Math.max(1, Number(form.get("days") ?? 30) || 30));
  if (!paystackConfigured()) redirect(`${back}?error=${encodeURIComponent("Paystack isn’t configured.")}`);
  const from = new Date(Date.now() - days * 86_400_000).toISOString();
  let msg = "";
  try {
    const r = await reconcile({ from, maxPages: 50 });
    msg = `Checked ${r.checked} Paystack transaction(s) from the last ${days} day(s); ${r.saved} saved or updated.`;
    await audit(staff, { action: "donation.reconcile", entity: "donations", summary: msg });
  } catch (e) {
    redirect(`${back}?error=${encodeURIComponent(`Sync failed: ${e instanceof Error ? e.message : "unknown error"}`)}`);
  }
  redirect(`${back}?ok=${encodeURIComponent(msg)}`);
}
