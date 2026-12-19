import "server-only";
import { withArabicAlts } from "@/content/images-ar";
import { cacheLife, cacheTag } from "next/cache";
import { draftMode } from "next/headers";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { withDefaults, type Doc } from "./fields";
import { DOCUMENTS, PAGE_FIELDS, pageArDefaults, pageDefaults, pageKey, type BuiltInPageKey, type DocumentDef, type DocumentKey } from "./documents";
import { applyBuiltInTranslation, applyTranslation, entryTranslationKey, translationKey } from "./translate";
import { COLLECTIONS } from "./collections";
import { builtIn } from "@/content/localized";
import { getLocale } from "@/i18n/server";
import type { Locale } from "@/i18n/config";
import { SECTION_AR_DEFAULTS, SECTION_AR_LABELS, SECTION_DEFAULTS, SECTION_TYPES, defaultHome, isSectionType, type HomeDoc, type HomeSection } from "./home-schema";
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

/**
 * A document in the page's language. Arabic = English document, then the
 * built-in Arabic where the English is unchanged, then the editors' saved
 * Arabic translation on top (empty fields keep the layer below).
 * `locale` defaults to the language of the page being rendered.
 */
export async function getDocument<K extends DocumentKey>(key: K, locale?: Locale) {
  const def: DocumentDef = DOCUMENTS[key];
  type D = ReturnType<(typeof DOCUMENTS)[K]["defaults"]>;
  const defaults = def.defaults() as D;
  const doc = withDefaults((await readContent(key)) as Partial<D> | null, defaults);
  return (await translateDoc(key, def.fields, doc, defaults, def.arDefaults?.(), locale)) as D;
}

async function translateDoc(key: string, fields: DocumentDef["fields"], doc: Doc, enDefaults: Doc, arDefaults: Doc | undefined, locale?: Locale) {
  const lang = locale ?? (await getLocale());
  if (lang === "en") return doc;
  let out = arDefaults ? applyBuiltInTranslation(fields, doc, enDefaults, arDefaults) : doc;
  const saved = await readContent(translationKey(key, lang));
  if (saved) out = applyTranslation(fields, out, saved);
  return withArabicAlts(out);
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

export async function getHome(locale?: Locale): Promise<HomeDoc> {
  const raw = await readContent("home");
  const sections = Array.isArray(raw?.sections) ? (raw.sections as HomeSection[]).filter((s) => s && isSectionType(s.type)) : null;
  const home = sections?.length ? { sections } : defaultHome();
  const lang = locale ?? (await getLocale());
  if (lang === "en") return home;

  // Arabic: built-in Arabic where the English is unchanged, then the editors'
  // translation (admin → Homepage — Arabic), stored per section id as a
  // one-item list [{ label, ...content }].
  const saved = (await readContent(translationKey("home", lang))) as Record<string, unknown> | null;
  const savedFor = (id: string) => {
    const item = Array.isArray(saved?.[id]) ? (saved[id] as Record<string, unknown>[])[0] : undefined;
    if (!item || typeof item !== "object") return undefined;
    const { label, ...content } = item;
    return { label: typeof label === "string" ? label : undefined, content };
  };
  return withArabicAlts({
    sections: home.sections.map((s) => {
      const fields = SECTION_TYPES[s.type].fields as unknown as DocumentDef["fields"];
      const content = { ...SECTION_DEFAULTS[s.type], ...s.content } as Doc;
      const builtIn = SECTION_AR_DEFAULTS[s.type];
      let translated = builtIn ? applyBuiltInTranslation(fields, content, SECTION_DEFAULTS[s.type] as Doc, builtIn as Doc) : content;
      const tr = savedFor(s.id);
      if (tr?.content) translated = applyTranslation(fields, translated, tr.content);
      const label = tr?.label?.trim() || (s.label ? SECTION_AR_LABELS[s.label] : undefined) || s.label;
      return { ...s, label, content: translated };
    }),
  });
}

export async function getPageMeta(key: BuiltInPageKey, locale?: Locale) {
  const defaults = pageDefaults(key);
  const doc = withDefaults((await readContent(pageKey(key))) as Partial<typeof defaults> | null, defaults);
  return (await translateDoc(pageKey(key), PAGE_FIELDS, doc, defaults, pageArDefaults(key), locale)) as typeof defaults;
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
  return (await getEntries(collection))?.find((e) => e.slug === slug) ?? null;
}

/**
 * Public entries in the page's language. Arabic: the editors' translation of
 * each entry (title, fields, SEO words), else — for entries imported from the
 * original content and not since edited — the built-in Arabic.
 */
export async function getEntries(collection: CollectionKey, locale?: Locale): Promise<Entry[] | null> {
  const rows = await readEntries(collection);
  const lang = locale ?? (await getLocale());
  if (!rows || lang === "en") return rows;
  const def = COLLECTIONS[collection];
  const fields = def.fields as DocumentDef["fields"];
  const seed = "seed" in def && def.seed ? { en: def.seed(), tr: def.seed(builtIn(lang)) } : null;
  return withArabicAlts(await Promise.all(
    rows.map(async (e) => {
      let out: Entry = e;
      const i = seed ? seed.en.findIndex((x) => x.slug === e.slug) : -1;
      if (seed && i >= 0) {
        out = {
          ...out,
          title: e.title === seed.en[i].title ? seed.tr[i].title : e.title,
          data: applyBuiltInTranslation(fields, e.data, seed.en[i].data, seed.tr[i].data),
        };
      }
      const tr = await readContent(entryTranslationKey(collection, e.id, lang));
      if (!tr) return out;
      const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : "");
      return {
        ...out,
        title: text(tr.title) || out.title,
        data: applyTranslation(fields, out.data, tr),
        seo: {
          ...out.seo,
          ...(text(tr.seoTitle) ? { title: tr.seoTitle } : {}),
          ...(text(tr.seoDescription) ? { description: tr.seoDescription } : {}),
        },
      };
    }),
  ));
}
