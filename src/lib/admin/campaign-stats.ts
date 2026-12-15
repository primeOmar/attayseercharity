import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** Verified online totals per campaign slug and currency (from the campaign_totals view). */
export async function onlineTotals() {
  const map = new Map<string, { raised: number; gifts: number; donors: number }>();
  const { data } = await createSupabaseAdmin().from("campaign_totals").select("campaign, currency, raised, gifts, donors");
  for (const t of data ?? []) map.set(`${t.campaign}|${t.currency}`, { raised: Number(t.raised), gifts: Number(t.gifts), donors: Number(t.donors) });
  return map;
}

export const money = (n: number, currency: string) =>
  new Intl.NumberFormat(currency === "KES" ? "en-KE" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
