import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { CurrencyCode } from "@/types/content";
import { redactEmails } from "@/lib/redact";

/**
 * Minimal Paystack client (server only — the secret key never reaches the browser).
 * Docs: https://paystack.com/docs/api/
 *
 * Sandbox vs live is decided purely by the key: `sk_test_…` runs in test mode
 * (no real money moves), `sk_live_…` takes real payments.
 */

const API = "https://api.paystack.co";

/** Currencies this foundation's Paystack (Kenya) account can charge in. */
export const PAYSTACK_CURRENCIES = ["KES", "USD"] as const satisfies readonly CurrencyCode[];
export type PaystackCurrency = (typeof PAYSTACK_CURRENCIES)[number];

/** Sensible bounds, in major units, so typos ("250000000") are caught early. */
export const AMOUNT_LIMITS: Record<PaystackCurrency, { min: number; max: number }> = {
  KES: { min: 100, max: 1_000_000 },
  USD: { min: 2, max: 10_000 },
};

/**
 * Can we charge USD natively? Paystack must enable USD on the merchant account
 * first (it currently rejects it). Until then USD gifts are charged as the KES
 * equivalent — see app/donate/actions.ts.
 */
export function paystackUsdEnabled() {
  return process.env.PAYSTACK_USD_ENABLED === "true";
}

export function paystackConfigured() {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

export function paystackTestMode() {
  return (process.env.PAYSTACK_SECRET_KEY ?? "").startsWith("sk_test_");
}

export class PaystackError extends Error {}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new PaystackError("Online giving is not configured yet.");

  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init.headers },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !body?.status) {
    // Paystack's message is safe to log, but keep what we show donors generic.
    console.error(redactEmails(`[paystack] ${init.method ?? "GET"} ${path} → ${res.status}: ${body?.message ?? "no body"}`));
    throw new PaystackError(body?.message ?? `Paystack request failed (${res.status})`);
  }
  return body.data as T;
}

/** Paystack amounts are in the currency's subunit (cents). */
export const toSubunit = (amount: number) => Math.round(amount * 100);
export const fromSubunit = (amount: number) => amount / 100;

export interface InitializeInput {
  email: string;
  amount: number; // major units
  currency: PaystackCurrency;
  reference: string;
  callbackUrl: string;
  plan?: string;
  /** Restrict checkout methods (card, mobile_money, bank, …); all enabled ones when omitted. */
  channels?: string[];
  metadata?: Record<string, unknown>;
}

export async function initializeTransaction(input: InitializeInput) {
  return call<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: toSubunit(input.amount),
      currency: input.currency,
      reference: input.reference,
      callback_url: input.callbackUrl,
      ...(input.plan ? { plan: input.plan } : {}),
      ...(input.channels?.length ? { channels: input.channels } : {}),
      metadata: input.metadata,
    }),
  });
}

export interface VerifiedTransaction {
  status: "success" | "failed" | "abandoned" | "ongoing" | "pending" | "processing" | "queued" | "reversed";
  reference: string;
  amount: number; // subunits
  currency: string;
  paid_at: string | null;
  channel: string;
  customer: { email: string };
  metadata: {
    donor_name?: string;
    frequency?: string;
    designation?: string;
    /** Present when a USD gift was charged as KES. */
    pledged_amount?: number;
    pledged_currency?: string;
  } | null;
  plan?: unknown;
}

export async function verifyTransaction(reference: string) {
  return call<VerifiedTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/**
 * Monthly giving uses a Paystack plan per (amount, currency). Plans are found by
 * name and created on first use, so no dashboard setup is needed.
 */
export async function ensureMonthlyPlan(amount: number, currency: PaystackCurrency) {
  const name = `Monthly gift — ${currency} ${amount}`;
  const plans = await call<{ name: string; plan_code: string; amount: number; currency: string; interval: string }[]>(
    `/plan?perPage=100&interval=monthly&amount=${toSubunit(amount)}`,
  );
  const existing = plans.find((p) => p.name === name && p.currency === currency && p.interval === "monthly");
  if (existing) return existing.plan_code;
  const created = await call<{ plan_code: string }>("/plan", {
    method: "POST",
    body: JSON.stringify({ name, interval: "monthly", amount: toSubunit(amount), currency }),
  });
  return created.plan_code;
}

/** Webhook authenticity: HMAC-SHA512 of the raw body with the secret key. */
export function validWebhookSignature(rawBody: string, signature: string | null) {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key || !signature) return false;
  const expected = createHmac("sha512", key).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface Subscription {
  subscription_code: string;
  email_token: string;
  amount: number; // subunits
  status: string;
  next_payment_date: string | null;
  plan: { name: string; plan_code: string; currency: string; interval: string; amount: number };
  customer: { email: string; first_name: string | null; last_name: string | null };
}

export async function fetchSubscription(code: string) {
  return call<Subscription>(`/subscription/${encodeURIComponent(code)}`);
}

/**
 * A short-lived Paystack page where the donor can update their card or cancel.
 * Returns null on failure (emails then fall back to "reply to us").
 */
export async function manageLink(code: string): Promise<string | null> {
  try {
    const d = await call<{ link: string }>(`/subscription/${encodeURIComponent(code)}/manage/link`);
    return d.link ?? null;
  } catch {
    return null;
  }
}

/** Store the donor's name on their Paystack customer record (best effort). */
export async function upsertCustomerName(email: string, fullName: string) {
  const [first_name, ...rest] = fullName.trim().split(/\s+/);
  if (!first_name) return;
  const last_name = rest.join(" ") || undefined;
  try {
    const c = await call<{ customer_code: string; first_name: string | null }>("/customer", {
      method: "POST",
      body: JSON.stringify({ email, first_name, last_name }),
    });
    // POST returns the existing customer for a known email; update its name if needed.
    if (c.first_name !== first_name) {
      await call(`/customer/${encodeURIComponent(c.customer_code)}`, {
        method: "PUT",
        body: JSON.stringify({ first_name, last_name }),
      });
    }
  } catch {
    // never block a donation over this
  }
}

/* ---------------------------------------------------------------------------
 * Donor panel reads. Always keyed by the donor's *verified* login email, so a
 * donor can only ever see their own Paystack records.
 * ------------------------------------------------------------------------- */

export interface DonorTransaction {
  id: number;
  reference: string;
  status: VerifiedTransaction["status"];
  amount: number; // subunits
  currency: string;
  channel: string;
  paid_at: string | null;
  created_at: string;
  metadata: VerifiedTransaction["metadata"] | string | null;
  plan?: unknown;
  customer: { email: string };
}

async function customerIdForEmail(email: string): Promise<number | null> {
  try {
    const c = await call<{ id: number; email: string }>(`/customer/${encodeURIComponent(email)}`);
    return c.email?.toLowerCase() === email.toLowerCase() ? c.id : null;
  } catch {
    return null; // no Paystack customer yet = no gifts yet
  }
}

/** Successful and pending gifts for this email, newest first (up to 200). */
export async function donorTransactions(email: string): Promise<DonorTransaction[]> {
  const id = await customerIdForEmail(email);
  if (!id) return [];
  const pages = await Promise.all(
    [1, 2].map((page) => call<DonorTransaction[]>(`/transaction?customer=${id}&perPage=100&page=${page}`).catch(() => [])),
  );
  return pages
    .flat()
    .filter((t) => t.customer?.email?.toLowerCase() === email.toLowerCase())
    .filter((t) => ["success", "reversed", "pending", "processing", "ongoing", "queued"].includes(t.status))
    .sort((a, b) => +new Date(b.paid_at ?? b.created_at) - +new Date(a.paid_at ?? a.created_at));
}

export async function donorTransaction(email: string, reference: string) {
  try {
    const tx = await verifyTransaction(reference);
    return tx.customer.email.toLowerCase() === email.toLowerCase() ? tx : null;
  } catch {
    return null;
  }
}

export async function donorSubscriptions(email: string): Promise<Subscription[]> {
  const id = await customerIdForEmail(email);
  if (!id) return [];
  const subs = await call<Subscription[]>(`/subscription?customer=${id}&perPage=50`).catch(() => []);
  return subs.filter((s) => s.customer?.email?.toLowerCase() === email.toLowerCase());
}

/** Normalise Paystack metadata (object, "" or JSON string). */
export function txMeta(m: DonorTransaction["metadata"]): NonNullable<VerifiedTransaction["metadata"]> {
  if (m && typeof m === "object") return m;
  if (typeof m === "string" && m.trim().startsWith("{")) {
    try {
      return JSON.parse(m);
    } catch {
      /* ignore */
    }
  }
  return {};
}

/* ---------------------------------------------------------------------------
 * Admin: reconciliation and refunds
 * ------------------------------------------------------------------------- */

/** A transaction as Paystack's list/verify/webhook payloads describe it (fields we use). */
export interface PaystackTx {
  id?: number;
  reference: string;
  status: string;
  amount: number; // subunits
  currency: string;
  fees?: number | null; // subunits
  channel?: string | null;
  paid_at?: string | null;
  paidAt?: string | null;
  created_at?: string | null;
  createdAt?: string | null;
  customer?: { email?: string; first_name?: string | null; last_name?: string | null } | null;
  authorization?: { country_code?: string | null; channel?: string | null } | null;
  metadata?: unknown;
  plan?: unknown;
  plan_object?: { plan_code?: string } | null;
  subscription?: { subscription_code?: string } | null;
}

/** One page of transactions in a date range (newest first). */
export async function listTransactions({ from, to, page = 1, perPage = 100 }: { from?: string; to?: string; page?: number; perPage?: number }) {
  const q = new URLSearchParams({ perPage: String(perPage), page: String(page) });
  if (from) q.set("from", from);
  if (to) q.set("to", to);
  return call<PaystackTx[]>(`/transaction?${q}`);
}

export async function fetchTransactionByReference(reference: string) {
  return call<PaystackTx>(`/transaction/verify/${encodeURIComponent(reference)}`);
}

/** Full or partial refund (amount in subunits; omit for full). */
export async function createRefund(reference: string, amountSubunits?: number, note?: string) {
  return call<{ status: string; amount: number; currency: string }>(`/refund`, {
    method: "POST",
    body: JSON.stringify({
      transaction: reference,
      ...(amountSubunits ? { amount: amountSubunits } : {}),
      ...(note ? { merchant_note: note.slice(0, 200) } : {}),
    }),
  });
}
