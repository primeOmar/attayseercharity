import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { draftMode } from "next/headers";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { withDefaults } from "./fields";
import { DOCUMENTS, pageDefaults, pageKey, type BuiltInPageKey, type DocumentKey } from "./documents";
import { defaultHome, isSectionType, type HomeDoc, type HomeSection } from "./home-schema";
import type { CollectionKey } from "./collections";

/**
 * Public reads of CMS content. Everything is cached and tagged:
 *   content:<key>      one site_content document
 *   entries:<coll>     one collection
 * Admin actions call updateTag(...) so changes show on the next request.
 * In Draft Mode (admin preview) caching is bypassed and drafts are returned.
 * Scheduled items are served once their time passes, without waiting for cron:
 * the cache lifetime is cut to expire at the scheduled moment.
 */

export const contentTag = (key: string) => `content:${key}`;
export const entriesTag = (collection: string) => `entries:${collection}`;

/** Seconds until an ISO time, clamped for cacheLife. */
function secondsUntil(iso: string) {
  return Math.max(60, Math.ceil((Date.parse(iso) - Date.now()) / 1000));
}

async function isPreview() {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false;
  }
}

/** Raw document JSON (published, or draft in preview), or null if none saved. */
export async function readContent(key: string): Promise<Record<string, unknown> | null> {
  "use cache";
  cacheTag("content", contentTag(key));
  const preview = await isPreview();
  if (!supabaseConfigured()) {
    cacheLife("hours");
    return null;
  }
  try {
    const { data, error } = await createSupabaseAdmin()
      .from("site_content")
      .select("draft, published, scheduled_at")
      .eq("key", key)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) {
      cacheLife("days");
      return null;
    }
    if (preview) return (data.draft ?? data.published) as Record<string, unknown> | null;
    const scheduled = data.scheduled_at as string | null;
    if (scheduled && Date.parse(scheduled) <= Date.now()) {
      cacheLife("days");
      return (data.draft ?? data.published) as Record<string, unknown> | null;
    }
    if (scheduled) cacheLife({ stale: 60, revalidate: secondsUntil(scheduled), expire: secondsUntil(scheduled) + 60 });
    else cacheLife("days");
    return data.published as Record<string, unknown> | null;
  } catch (err) {
    console.error(`[content] ${key} load failed:`, err instanceof Error ? err.message : err);
    cacheLife("minutes"); // retry soon rather than caching the failure
    return null;
  }
}

export async function getDocument<K extends DocumentKey>(key: K) {
  const def = DOCUMENTS[key];
  type D = ReturnType<(typeof DOCUMENTS)[K]["defaults"]>;
  return withDefaults((await readContent(key)) as Partial<D> | null, def.defaults() as D);
}

export type SiteSettings = Omit<ReturnType<(typeof DOCUMENTS)["settings"]["defaults"]>, "phones" | "logo" | "favicon" | "announcementLink"> & {
  phones: string[];
  logo: { src: string; alt: string; width: number; height: number } | null;
  favicon: { src: string; width: number; height: number } | null;
  announcementLink: { label: string; href: string };
};

export async function getSettings(): Promise<SiteSettings> {
  return (await getDocument("settings")) as SiteSettings;
}

export interface NavLink {
  label: string;
  href: string;
  description?: string;
}
export interface Navigation {
  main: NavLink[];
  secondary: NavLink[];
  headerCta: NavLink;
  footer: { title: string; items: NavLink[] }[];
  footerBlurb: string;
  showNewsletter: boolean;
}

export async function getNavigation(): Promise<Navigation> {
  return (await getDocument("navigation")) as unknown as Navigation;
}

export async function getHome(): Promise<HomeDoc> {
  const raw = await readContent("home");
  const sections = Array.isArray(raw?.sections) ? (raw.sections as HomeSection[]).filter((s) => s && isSectionType(s.type)) : null;
  return sections?.length ? { sections } : defaultHome();
}

export async function getPageMeta(key: BuiltInPageKey) {
  const defaults = pageDefaults(key);
  return withDefaults((await readContent(pageKey(key))) as Partial<typeof defaults> | null, defaults);
}

// ── Collections ─────────────────────────────────────────────────────────────

export interface Entry<D = Record<string, unknown>> {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "published" | "scheduled" | "archived";
  data: D;
  seo: Record<string, unknown>;
  featured: boolean;
  sort_order: number;
  publish_at: string | null;
  published_at: string | null;
  updated_at: string;
}

/**
 * Public entries of a collection, or null when none are live yet (so callers
 * fall back to the original hand-written content).
 */
export async function readEntries(collection: CollectionKey): Promise<Entry[] | null> {
  "use cache";
  cacheTag("entries", entriesTag(collection));
  const preview = await isPreview();
  if (!supabaseConfigured()) {
    cacheLife("hours");
    return null;
  }
  try {
    const { data, error } = await createSupabaseAdmin()
      .from("entries")
      .select("id, slug, title, status, data, seo, featured, sort_order, publish_at, published_at, updated_at")
      .eq("collection", collection)
      .order("sort_order", { ascending: true })
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(500);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Entry[];
    if (!rows.length) {
      cacheLife("days");
      return null;
    }
    const now = Date.now();
    const upcoming = rows
      .filter((r) => r.status === "scheduled" && r.publish_at && Date.parse(r.publish_at) > now)
      .map((r) => r.publish_at!)
      .sort()[0];
    if (upcoming) cacheLife({ stale: 60, revalidate: secondsUntil(upcoming), expire: secondsUntil(upcoming) + 60 });
    else cacheLife("days");
    const visible = rows.filter(
      (r) =>
        r.status === "published" ||
        (r.status === "scheduled" && r.publish_at && Date.parse(r.publish_at) <= now) ||
        (preview && r.status !== "archived"),
    );
    // Nothing live yet (e.g. only drafts): keep showing the original content.
    return visible.length ? visible : null;
  } catch (err) {
    console.error(`[entries] ${collection} load failed:`, err instanceof Error ? err.message : err);
    cacheLife("minutes");
    return null;
  }
}

export async function getEntry(collection: CollectionKey, slug: string) {
  return (await readEntries(collection))?.find((e) => e.slug === slug) ?? null;
}
