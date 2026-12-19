import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getCampaigns } from "@/lib/campaigns";
import { donorSubscriptions, donorTransactions } from "@/lib/paystack";
import { sendEmail } from "@/lib/email";
import { accountEmails } from "@/lib/donor-emails";
import { unsubscribeToken } from "@/lib/email-links";
import { site } from "@/content/site";
import { donorLocale } from "@/lib/donations";
import { localizeHref, type Locale } from "@/i18n/config";

/**
 * Weekly "give again" nudge (Vercel Cron → vercel.json). Respectful by design —
 * a donor is only emailed if ALL hold:
 *   • they opted in to giving reminders;
 *   • they have given before, but not in the last 90 days;
 *   • they have no active monthly gift (they're already giving);
 *   • we haven't nudged them in the last 90 days.
 * Protected by CRON_SECRET (Vercel sends it as a Bearer token).
 */
export const maxDuration = 300;

const QUIET_DAYS = 90;
const BATCH = 100;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!supabaseConfigured()) return Response.json({ skipped: "supabase not configured" });

  const db = createSupabaseAdmin();
  const cutoff = new Date(Date.now() - QUIET_DAYS * 86_400_000);
  const { data: profiles, error } = await db
    .from("profiles")
    .select("id, email, full_name, last_nudged_at")
    .eq("notify_reminders", true)
    .or(`last_nudged_at.is.null,last_nudged_at.lt.${cutoff.toISOString()}`)
    .limit(BATCH);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? site.url).replace(/\/$/, "");
  const url = (path: string, locale: Locale) => `${base}${localizeHref(path, locale)}`;
  // Each donor hears from us in the language they gave in.
  const projectsIn = new Map<Locale, { title: string; url: string }[]>();
  const projectsFor = async (locale: Locale) => {
    if (!projectsIn.has(locale)) {
      projectsIn.set(locale, (await getCampaigns(locale)).slice(0, 3).map((c) => ({ title: c.title, url: url(`/campaigns/${c.slug}`, locale) })));
    }
    return projectsIn.get(locale)!;
  };

  let sent = 0;
  let skipped = 0;
  for (const p of profiles ?? []) {
    const email = p.email as string;
    const [txs, subs] = await Promise.all([donorTransactions(email), donorSubscriptions(email)]);
    const completed = txs.filter((t) => t.status === "success");
    const lastGift = completed[0] ? new Date(completed[0].paid_at ?? completed[0].created_at) : null;
    const givingMonthly = subs.some((s) => s.status === "active");
    if (!lastGift || lastGift > cutoff || givingMonthly) {
      skipped++;
      continue;
    }
    const locale = await donorLocale(email);
    const ok = await sendEmail(
      accountEmails.nudge({
        to: email,
        name: p.full_name as string | null,
        projects: await projectsFor(locale),
        giveUrl: url("/donate#give", locale),
        unsubscribe: url(`/unsubscribe?t=${encodeURIComponent(unsubscribeToken(p.id as string, "reminders"))}`, locale),
        key: `${p.id}-${new Date().toISOString().slice(0, 10)}`,
        locale,
      }),
    );
    if (ok) {
      sent++;
      await db.from("profiles").update({ last_nudged_at: new Date().toISOString() }).eq("id", p.id);
    }
  }
  return Response.json({ checked: profiles?.length ?? 0, sent, skipped });
}
