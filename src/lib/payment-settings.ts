import "server-only";
import { getDocument } from "@/lib/content/store";
import { donation } from "@/content/site";
import type { CurrencyCode } from "@/types/content";

export interface PaymentSettings {
  enabled: boolean;
  currencies: CurrencyCode[];
  channels: string[];
  monthly: boolean;
  presets: Record<CurrencyCode, number[]>;
}

const nums = (v: unknown, fallback: number[]) => {
  const list = (Array.isArray(v) ? v : []).map((x) => Math.round(Number(String(x).replace(/[,\s]/g, "")))).filter((n) => Number.isFinite(n) && n > 0);
  return list.length >= 2 ? list.slice(0, 6) : fallback;
};

/** Donation options from Admin → Payments → Settings (defaults = the original site). */
export async function paymentSettings(): Promise<PaymentSettings> {
  const d = (await getDocument("payments")) as Record<string, unknown>;
  const currencies = (Array.isArray(d.currencies) ? d.currencies : []).filter((c): c is CurrencyCode => c === "KES" || c === "USD");
  return {
    enabled: d.paystackEnabled !== false,
    currencies: currencies.length ? currencies : donation.currencies,
    channels: Array.isArray(d.channels) ? (d.channels as string[]) : [],
    monthly: d.monthlyEnabled !== false,
    presets: {
      ...donation.presets,
      KES: nums(d.presetsKES, donation.presets.KES as number[]),
      USD: nums(d.presetsUSD, donation.presets.USD as number[]),
    } as Record<CurrencyCode, number[]>,
  };
}
