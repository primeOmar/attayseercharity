import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { usdToKesRate } from "@/lib/fx";

/**
 * Giving analytics computed from the verified `donations` table. Amounts are
 * reported in KES; USD gifts (when enabled) are converted at today's rate and
 * labelled as estimates. Figures are operational, not audited accounts.
 */

export interface DonationRow {
  id: string;
  reference: string;
  email: string;
  donor_name: string | null;
  amount: number;
  currency: string;
  fees: number;
  refunded_amount: number;
  status: string;
  type: string;
  channel: string | null;
  campaign: string | null;
  country: string | null;
  pledged_currency: string | null;
  paid_at: string | null;
  created_at: string;
  provider: string;
  provider_id: string | null;
  pledged_amount: number | null;
  campaign_label: string | null;
  anonymous: boolean;
  subscription_code: string | null;
  verified_at: string | null;
}

const COLUMNS =
  "id, reference, email, donor_name, amount, currency, fees, refunded_amount, status, type, channel, campaign, country, pledged_currency, paid_at, created_at, provider, provider_id, pledged_amount, campaign_label, anonymous, subscription_code, verified_at";

export async function loadDonations({ from, to, statuses }: { from?: string | Date; to?: string | Date; statuses?: string[] } = {}) {
  const iso = (d: string | Date) => (typeof d === "string" ? d : d.toISOString());
  const db = createSupabaseAdmin();
  const rows: DonationRow[] = [];
  // Page through in chunks of 1,000 (PostgREST default cap), up to 50,000 rows.
  for (let offset = 0; offset < 50_000; offset += 1000) {
    let q = db.from("donations").select(COLUMNS).order("created_at", { ascending: false }).range(offset, offset + 999);
    if (from) q = q.gte("created_at", iso(from));
    if (to) q = q.lt("created_at", iso(to));
    if (statuses?.length) q = q.in("status", statuses);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    rows.push(...((data ?? []) as DonationRow[]).map((r) => ({ ...r, amount: Number(r.amount), fees: Number(r.fees), refunded_amount: Number(r.refunded_amount) })));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export const isCounted = (r: DonationRow) => r.status === "successful" || r.status === "refunded";
const when = (r: DonationRow) => new Date(r.paid_at ?? r.created_at);

export async function summarize(rows: DonationRow[]) {
  const rate = await usdToKesRate();
  const kes = (amount: number, currency: string) => (currency === "USD" ? amount * rate : amount);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const counted = rows.filter(isCounted);

  let gross = 0;
  let fees = 0;
  let refunds = 0;
  let month = 0;
  let year = 0;
  const byMonth = new Map<string, number>();
  const byYear = new Map<string, number>();
  const byCampaign = new Map<string, number>();
  const byChannel = new Map<string, number>();
  const byCurrency = new Map<string, number>();
  let local = 0;
  let international = 0;
  let recurring = 0;
  let oneTime = 0;

  for (const r of counted) {
    const amt = kes(r.amount, r.currency);
    const ref = kes(r.refunded_amount, r.currency);
    const d = when(r);
    gross += amt;
    fees += kes(r.fees, r.currency);
    refunds += ref;
    const net = amt - ref;
    if (d >= monthStart) month += net;
    if (d >= yearStart) year += net;
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    byMonth.set(mk, (byMonth.get(mk) ?? 0) + net);
    byYear.set(String(d.getFullYear()), (byYear.get(String(d.getFullYear())) ?? 0) + net);
    byCampaign.set(r.campaign ?? "general", (byCampaign.get(r.campaign ?? "general") ?? 0) + net);
    byChannel.set(r.channel ?? "other", (byChannel.get(r.channel ?? "other") ?? 0) + net);
    const cur = r.pledged_currency ?? r.currency;
    byCurrency.set(cur, (byCurrency.get(cur) ?? 0) + net);
    const intl = (r.country && r.country !== "KE") || r.pledged_currency === "USD" || r.currency === "USD";
    if (intl) international += net;
    else local += net;
    if (r.type === "monthly") recurring += net;
    else oneTime += net;
  }

  const last12 = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { label: d.toLocaleDateString("en-GB", { month: "short" }), key, value: Math.round(byMonth.get(key) ?? 0) };
  });

  const monthlyDonors = new Set(
    counted.filter((r) => r.type === "monthly" && when(r) >= new Date(now.getTime() - 40 * 86_400_000)).map((r) => r.email.toLowerCase()),
  );

  return {
    rate,
    gross,
    fees,
    refunds,
    net: gross - refunds - fees,
    month,
    year,
    giftCount: counted.length,
    pending: rows.filter((r) => r.status === "pending").length,
    failed: rows.filter((r) => r.status === "failed").length,
    cancelled: rows.filter((r) => r.status === "cancelled").length,
    activeMonthlyDonors: monthlyDonors.size,
    donorCount: new Set(counted.map((r) => r.email.toLowerCase())).size,
    newDonorsThisMonth: newDonors(counted, monthStart),
    last12,
    byYear: [...byYear.entries()].sort().map(([label, value]) => ({ label, value: Math.round(value) })),
    byCampaign: [...byCampaign.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value: Math.round(value) })),
    byChannel: [...byChannel.entries()].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label: channelLabel(label), value: Math.round(value) })),
    byCurrency: [...byCurrency.entries()].map(([label, value]) => ({ label, value: Math.round(value) })),
    localVsInternational: [
      { label: "Kenya", value: Math.round(local) },
      { label: "International", value: Math.round(international) },
    ],
    recurringVsOneTime: [
      { label: "One-time", value: Math.round(oneTime) },
      { label: "Monthly", value: Math.round(recurring) },
    ],
    hasUsd: counted.some((r) => r.currency === "USD"),
  };
}

function newDonors(counted: DonationRow[], since: Date) {
  const first = new Map<string, Date>();
  for (const r of counted) {
    const e = r.email.toLowerCase();
    const d = when(r);
    if (!first.has(e) || d < first.get(e)!) first.set(e, d);
  }
  return [...first.values()].filter((d) => d >= since).length;
}

export function channelLabel(c: string) {
  return (
    { card: "Card", mobile_money: "M-Pesa / mobile money", bank: "Bank", bank_transfer: "Bank transfer", ussd: "USSD", apple_pay: "Apple Pay", qr: "QR", other: "Other" }[c] ??
    c.replace(/_/g, " ")
  );
}

export const kesFormat = (n: number) => `KES ${Math.round(n).toLocaleString("en-KE")}`;
