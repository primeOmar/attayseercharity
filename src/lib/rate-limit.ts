import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

/** A stable, non-reversible id for the visitor's IP (we never store raw IPs for forms). */
export async function clientKey() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "local").split(",")[0].trim();
  return createHash("sha256").update(`${ip}|${process.env.EMAIL_LINK_SECRET ?? "atd"}`).digest("hex").slice(0, 24);
}

/**
 * Sliding-window limit backed by Postgres (works across serverless instances).
 * Returns false when `key` already has `limit` events in the last `windowSec`.
 * Fails open if the database is unreachable — forms stay usable.
 */
export async function allow(key: string, limit: number, windowSec: number) {
  try {
    const db = createSupabaseAdmin();
    const since = new Date(Date.now() - windowSec * 1000).toISOString();
    const { count } = await db.from("rate_events").select("id", { count: "exact", head: true }).eq("key", key).gte("at", since);
    if ((count ?? 0) >= limit) return false;
    await db.from("rate_events").insert({ key });
    // Light housekeeping: drop events older than a day, now and then.
    if (Math.random() < 0.02) await db.from("rate_events").delete().lt("at", new Date(Date.now() - 86_400_000).toISOString());
    return true;
  } catch (err) {
    console.error("[rate-limit] check failed", err instanceof Error ? err.message : err);
    return true;
  }
}
