import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { withDefaults } from "@/lib/content/fields";
import type { ContentDef } from "@/lib/content/registry";

export interface ContentRow {
  draft: Record<string, unknown> | null;
  published: Record<string, unknown> | null;
  scheduled_at: string | null;
  published_at: string | null;
  updated_at: string | null;
  publishedBy: string | null;
  updatedBy: string | null;
}

/** Current state of a content document for the editor (never cached). */
export async function loadContentRow(key: string): Promise<ContentRow | null> {
  if (!supabaseConfigured()) return null;
  const { data, error } = await createSupabaseAdmin()
    .from("site_content")
    .select("draft, published, scheduled_at, published_at, updated_at, pub:published_by(full_name, email), upd:updated_by(full_name, email)")
    .eq("key", key)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const who = (p: unknown) => {
    const r = (Array.isArray(p) ? p[0] : p) as { full_name?: string | null; email?: string } | null;
    return r ? r.full_name || r.email || null : null;
  };
  return {
    draft: data.draft as Record<string, unknown> | null,
    published: data.published as Record<string, unknown> | null,
    scheduled_at: data.scheduled_at as string | null,
    published_at: data.published_at as string | null,
    updated_at: data.updated_at as string | null,
    publishedBy: who(data.pub),
    updatedBy: who(data.upd),
  };
}

/** What the editor should start from: draft → published → defaults. */
export function editorValue(def: ContentDef, row: ContentRow | null) {
  const base = row?.draft ?? row?.published ?? null;
  return def.key === "home" ? (base ?? def.defaults()) : withDefaults(base, def.defaults());
}

/** Has the draft diverged from what's live? */
export function hasUnpublished(row: ContentRow | null) {
  if (!row?.draft) return false;
  return JSON.stringify(row.draft) !== JSON.stringify(row.published);
}
