import { revalidateTag } from "next/cache";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { contentTag, entriesTag } from "@/lib/content/store";

/**
 * Records scheduled content as published once its time has passed.
 * Visitors already see scheduled items on time (the public cache expires at
 * the scheduled moment); this job makes the database say so too.
 * Vercel Cron → vercel.json, protected by CRON_SECRET.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!supabaseConfigured()) return Response.json({ skipped: "supabase not configured" });

  const db = createSupabaseAdmin();
  const now = new Date().toISOString();

  const { data: docs } = await db.from("site_content").select("key, draft, scheduled_at").not("scheduled_at", "is", null).lte("scheduled_at", now);
  for (const d of docs ?? []) {
    await db.from("site_content").update({ published: d.draft, published_at: d.scheduled_at, scheduled_at: null }).eq("key", d.key);
    revalidateTag(contentTag(d.key as string), "max");
  }

  const { data: entries } = await db.from("entries").select("id, collection").eq("status", "scheduled").lte("publish_at", now);
  for (const e of entries ?? []) await db.from("entries").update({ status: "published" }).eq("id", e.id);
  for (const c of new Set((entries ?? []).map((e) => e.collection as string))) revalidateTag(entriesTag(c), "max");

  if ((docs?.length ?? 0) + (entries?.length ?? 0) > 0) {
    await db.from("audit_log").insert({
      action: "content.scheduled_publish",
      entity: "system",
      summary: `Scheduled publishing: ${docs?.length ?? 0} page(s), ${entries?.length ?? 0} item(s)`,
    });
  }
  return Response.json({ documents: docs?.length ?? 0, entries: entries?.length ?? 0 });
}
