import "server-only";
import { headers } from "next/headers";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { Staff } from "./session";

export interface AuditInput {
  action: string;
  entity: string;
  entityId?: string | null;
  summary?: string;
  before?: unknown;
  after?: unknown;
}

/** Strip values that should never sit in an audit row (secrets, huge blobs). */
function scrub(value: unknown): unknown {
  if (value === undefined) return null;
  const json = JSON.stringify(value, (k, v) => (/secret|password|token|key$/i.test(k) && typeof v === "string" ? "[redacted]" : v));
  if (json === undefined) return null;
  return json.length > 60_000 ? { truncated: true, preview: json.slice(0, 2000) } : JSON.parse(json);
}

/** Record an administrative action. Never throws: auditing must not break the action itself. */
export async function audit(actor: Pick<Staff, "id" | "email"> | null, input: AuditInput) {
  try {
    let ip: string | null = null;
    let userAgent: string | null = null;
    try {
      const h = await headers();
      ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip"))?.split(",")[0].trim() ?? null;
      userAgent = h.get("user-agent")?.slice(0, 300) ?? null;
    } catch {
      // Called outside a request (e.g. cron) — no request metadata.
    }
    const { error } = await createSupabaseAdmin()
      .from("audit_log")
      .insert({
        actor_id: actor?.id ?? null,
        actor_email: actor?.email ?? "system",
        action: input.action,
        entity: input.entity,
        entity_id: input.entityId ?? null,
        summary: input.summary?.slice(0, 500) ?? null,
        before: scrub(input.before),
        after: scrub(input.after),
        ip,
        user_agent: userAgent,
      });
    if (error) console.error("[audit] insert failed:", error.message);
  } catch (err) {
    console.error("[audit] failed", err);
  }
}
