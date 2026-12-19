import "server-only";
import { cache } from "react";
import { getCampaigns } from "@/lib/campaigns";
import { builtIn } from "@/content/localized";
import { dictionaries } from "@/i18n/dictionaries";
import { defaultLocale, intlLocale, type Locale } from "@/i18n/config";
import { donorSubscriptions, donorTransactions, fromSubunit, txMeta, type DonorTransaction } from "@/lib/paystack";
import { formatCurrency } from "@/lib/utils";
import type { CurrencyCode } from "@/types/content";

export interface Gift {
  reference: string;
  date: string; // ISO
  amount: number; // major units, as charged
  currency: CurrencyCode;
  amountLabel: string; // "$25 (charged as Ksh 3,250)" or "Ksh 2,500"
  designation: string; // human title
  designationSlug: string;
  kind: "One-time" | "Monthly";
  status: "Completed" | "Processing" | "Refunded";
  channel: string;
}

export interface GivingSummary {
  gifts: Gift[];
  completed: Gift[];
  /** Totals per currency, completed gifts only. */
  totals: { currency: CurrencyCode; amount: number }[];
  thisYear: { currency: CurrencyCode; amount: number }[];
  programmesSupported: number;
  firstGiftDate: string | null;
}

const money = (amount: number, currency: string) => formatCurrency(amount, currency as CurrencyCode);

async function toGift(t: DonorTransaction, titles: Map<string, string>, locale: Locale): Promise<Gift> {
  const words = dictionaries[locale].account.list;
  const m = txMeta(t.metadata);
  const amount = fromSubunit(t.amount);
  const charged = money(amount, t.currency);
  const slug = m.designation && titles.has(m.designation) ? m.designation : "general";
  const hasPlan = Boolean(t.plan && typeof t.plan === "object" && (t.plan as { plan_code?: string }).plan_code);
  return {
    reference: t.reference,
    date: t.paid_at ?? t.created_at,
    amount,
    currency: t.currency as CurrencyCode,
    amountLabel:
      m.pledged_currency === "USD" && m.pledged_amount ? words.chargedAs(money(m.pledged_amount, "USD"), charged) : charged,
    designation: titles.get(slug) ?? words.general,
    designationSlug: slug,
    kind: m.frequency === "monthly" || hasPlan ? "Monthly" : "One-time",
    status: t.status === "success" ? "Completed" : t.status === "reversed" ? "Refunded" : "Processing",
    channel: t.channel === "mobile_money" ? "M-Pesa" : t.channel === "card" ? words.card : t.channel,
  };
}

function sum(gifts: Gift[]) {
  const by = new Map<CurrencyCode, number>();
  for (const g of gifts) by.set(g.currency, (by.get(g.currency) ?? 0) + g.amount);
  return [...by].map(([currency, amount]) => ({ currency, amount }));
}

/** Everything the panel shows about a donor's giving. Deduped per request. */
export const getGivingSummary = cache(async (email: string, locale: Locale = defaultLocale): Promise<GivingSummary> => {
  const [txs, campaigns] = await Promise.all([donorTransactions(email), getCampaigns(locale)]);
  const titles = new Map<string, string>([
    ["general", dictionaries[locale].account.list.general],
    ...builtIn(locale).causes.map((c) => [c.slug, c.title] as [string, string]),
    ...campaigns.map((c) => [c.slug, c.title] as [string, string]),
  ]);
  const gifts = await Promise.all(txs.map((t) => toGift(t, titles, locale)));
  const completed = gifts.filter((g) => g.status === "Completed");
  const year = new Date().getFullYear();
  return {
    gifts,
    completed,
    totals: sum(completed),
    thisYear: sum(completed.filter((g) => new Date(g.date).getFullYear() === year)),
    programmesSupported: new Set(completed.map((g) => g.designationSlug)).size,
    firstGiftDate: completed.at(-1)?.date ?? null,
  };
});

export const getMonthlyGifts = cache(async (email: string) => {
  const subs = await donorSubscriptions(email);
  return subs
    .filter((s) => ["active", "non-renewing", "attention"].includes(s.status))
    .map((s) => ({
      code: s.subscription_code,
      status: s.status as "active" | "non-renewing" | "attention",
      amountLabel: money(fromSubunit(s.amount ?? s.plan.amount), s.plan.currency),
      nextDate: s.next_payment_date,
    }));
});

export const formatTotals = (t: { currency: CurrencyCode; amount: number }[]) =>
  t.length ? t.map((x) => money(x.amount, x.currency)).join(" + ") : money(0, "KES");

export const formatDay = (iso: string | null | undefined, locale: Locale = defaultLocale) =>
  iso ? new Intl.DateTimeFormat(intlLocale[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" }).format(new Date(iso)) : "—";
