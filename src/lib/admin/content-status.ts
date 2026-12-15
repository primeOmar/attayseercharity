import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";

export type DocState = "original" | "live" | "draft" | "scheduled";

/** Publishing state of every site_content key, for overview lists. */
export async function contentStates(): Promise<Map<string, { state: DocState; updatedAt: string | null }>> {
  const out = new Map<string, { state: DocState; updatedAt: string | null }>();
  if (!supabaseConfigured()) return out;
  const { data } = await createSupabaseAdmin().from("site_content").select("key, draft, published, scheduled_at, updated_at");
  for (const r of data ?? []) {
    const state: DocState = r.scheduled_at
      ? "scheduled"
      : JSON.stringify(r.draft) !== JSON.stringify(r.published) && r.draft
        ? "draft"
        : r.published
          ? "live"
          : "original";
    out.set(r.key as string, { state, updatedAt: r.updated_at as string | null });
  }
  return out;
}

export const STATE_LABEL: Record<DocState, string> = {
  original: "Original content",
  live: "Published",
  draft: "Unpublished changes",
  scheduled: "Scheduled",
};
export const STATE_TONE = { original: "neutral", live: "green", draft: "gold", scheduled: "blue" } as const;
