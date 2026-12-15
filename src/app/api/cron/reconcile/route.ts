import { reconcile } from "@/lib/donations";
import { paystackConfigured } from "@/lib/paystack";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";

/** Nightly safety net: re-reads the last 3 days of Paystack transactions so a missed webhook never loses a gift. */
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!supabaseConfigured() || !paystackConfigured()) return Response.json({ skipped: "not configured" });
  const from = new Date(Date.now() - 3 * 86_400_000).toISOString();
  try {
    const r = await reconcile({ from, maxPages: 20 });
    await createSupabaseAdmin().from("audit_log").insert({ action: "donation.reconcile", entity: "system", summary: `Nightly sync: checked ${r.checked}, saved ${r.saved}` });
    return Response.json(r);
  } catch (e) {
    console.error("[cron/reconcile]", e);
    return Response.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
