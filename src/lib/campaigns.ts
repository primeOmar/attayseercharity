import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { builtIn } from "@/content/localized";
import { getLocale } from "@/i18n/server";
import type { Locale } from "@/i18n/config";
import { readContent } from "@/lib/content/store";
import { CAMPAIGN_FIELDS } from "@/lib/content/campaign-fields";
import { applyTranslation, campaignTranslationKey } from "@/lib/content/translate";
import { images } from "@/content/images";
import { supabaseAnonKey, supabaseConfigured, supabaseUrl } from "@/lib/supabase/env";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { Campaign, CurrencyCode, ImageAsset } from "@/types/content";

export const PROJECTS_TAG = "projects";

/** Image library keys an admin can choose for a project. */
export const projectImageKeys = Object.keys(images) as (keyof typeof images)[];

export interface ProjectRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string | null;
  cause_slug: string;
  image_key: string;
  when_label: string | null;
  goal: number | null;
  raised: number | null;
  currency: CurrencyCode;
  featured: boolean;
  status: CampaignStatus;
  published_at: string | null;
  notified_at: string | null;
  category?: string | null;
  beneficiary?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  image_url?: string | null;
  gallery?: ImageAsset[] | null;
  cta_label?: string | null;
  seo?: Record<string, unknown> | null;
}

export const CAMPAIGN_STATUSES = ["draft", "upcoming", "active", "completed", "paused", "archived"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
/** Statuses shown on the public website (also enforced by row-level security). */
export const PUBLIC_CAMPAIGN_STATUSES: CampaignStatus[] = ["upcoming", "active", "completed", "paused"];

export type CampaignWithBody = Campaign & {
  /** projects.id — present for campaigns created in the admin. */
  id?: string;
  body?: string | null;
  publishedAt?: string | null;
  fromDb?: boolean;
  status?: CampaignStatus;
  beneficiary?: string | null;
  startDate?: string | null;
  gallery?: ImageAsset[];
  ctaLabel?: string | null;
  /** Verified online gifts (from the donations table) included in raised. */
  onlineRaised?: number;
  donors?: number;
  seo?: Record<string, unknown> | null;
};

export function rowToCampaign(r: ProjectRow, totals?: { raised: number; donors: number }): CampaignWithBody {
  const library = (images as Record<string, ImageAsset>)[r.image_key] ?? images.ctaChildren;
  const image: ImageAsset = r.image_url
    ? { src: r.image_url, alt: r.title, width: 1600, height: 1000 }
    : library;
  const online = totals?.raised ?? 0;
  const raised = (r.raised ?? 0) + online;
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    causeSlug: r.cause_slug,
    summary: r.summary,
    image,
    when: r.when_label ?? undefined,
    goal: r.goal ?? undefined,
    raised: r.goal || raised ? raised : undefined,
    onlineRaised: online,
    donors: totals?.donors ?? 0,
    endsOn: r.end_date ?? undefined,
    startDate: r.start_date ?? null,
    status: r.status,
    beneficiary: r.beneficiary ?? null,
    gallery: Array.isArray(r.gallery) ? r.gallery : [],
    ctaLabel: r.cta_label ?? null,
    seo: r.seo ?? null,
    currency: r.currency,
    featured: r.featured,
    verified: true,
    body: r.body,
    publishedAt: r.published_at,
    fromDb: true,
  };
}

/**
 * All public initiatives: the hand-written ones in content/home.ts plus
 * projects published from the admin panel (newest first; a DB project with the
 * same slug replaces the static one). Cached and tagged, so pages stay static
 * and refresh the moment an admin publishes (updateTag(PROJECTS_TAG)).
 */
/**
 * All public initiatives in the page's language: built-in ones in Arabic from
 * content/ar.ts; admin-created ones with the editors' Arabic translation
 * (site_content "campaign:<id>@ar"), each field falling back to English.
 */
export async function getCampaigns(locale?: Locale): Promise<CampaignWithBody[]> {
  const lang = locale ?? (await getLocale());
  const all = await loadCampaigns();
  if (lang === "en") return all;
  const translatedStatic = new Map(builtIn(lang).campaigns.map((c) => [c.slug, c]));
  return Promise.all(
    all.map(async (c) => {
      if (!c.fromDb) return { ...c, ...(translatedStatic.get(c.slug) ?? {}) };
      if (!c.id) return c;
      const tr = await readContent(campaignTranslationKey(c.id, lang));
      if (!tr) return c;
      const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : "");
      const f = applyTranslation(CAMPAIGN_FIELDS, { summary: c.summary, body: c.body ?? "", beneficiary: c.beneficiary ?? "", when_label: c.when ?? "", cta_label: c.ctaLabel ?? "" }, tr);
      return {
        ...c,
        title: text(tr.title) || c.title,
        summary: f.summary as string,
        body: (f.body as string) || c.body,
        beneficiary: (f.beneficiary as string) || c.beneficiary,
        when: (f.when_label as string) || c.when,
        ctaLabel: (f.cta_label as string) || c.ctaLabel,
        seo: {
          ...(c.seo ?? {}),
          ...(text(tr.seoTitle) ? { title: tr.seoTitle } : {}),
          ...(text(tr.seoDescription) ? { description: tr.seoDescription } : {}),
        },
      };
    }),
  );
}

async function loadCampaigns(): Promise<CampaignWithBody[]> {
  "use cache";
  cacheTag(PROJECTS_TAG);
  cacheLife("hours");

  let rows: ProjectRow[] = [];
  if (supabaseUrl && supabaseAnonKey) {
    try {
      // Anonymous client: RLS only exposes published/closed projects.
      const db = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false } });
      const { data, error } = await db
        .from("projects")
        .select("*")
        .in("status", PUBLIC_CAMPAIGN_STATUSES)
        .order("published_at", { ascending: false });
      if (error) console.error("[campaigns] load failed:", error.message);
      rows = (data as ProjectRow[] | null) ?? [];
    } catch (err) {
      console.error("[campaigns] load failed", err);
    }
  }
  const totals = await campaignTotals();
  const fromDb = rows.map((r) => rowToCampaign(r, totals.get(`${r.slug}|${r.currency}`)));
  const dbSlugs = new Set(fromDb.map((c) => c.slug));
  return [...fromDb, ...builtIn("en").campaigns.filter((c) => !dbSlugs.has(c.slug))];
}

export async function getCampaign(slug: string, locale?: Locale) {
  return (await getCampaigns(locale)).find((c) => c.slug === slug);
}

/** Verified online totals per campaign (successful gifts minus refunds), keyed "slug|currency". */
async function campaignTotals() {
  const map = new Map<string, { raised: number; donors: number }>();
  if (!supabaseConfigured()) return map;
  try {
    const { data, error } = await createSupabaseAdmin().from("campaign_totals").select("campaign, currency, raised, donors");
    if (error) throw new Error(error.message);
    for (const t of data ?? []) map.set(`${t.campaign}|${t.currency}`, { raised: Number(t.raised), donors: Number(t.donors) });
  } catch (err) {
    console.error("[campaigns] totals failed:", err instanceof Error ? err.message : err);
  }
  return map;
}

export interface CampaignUpdate {
  id: string;
  title: string;
  body: string;
  created_at: string;
}

/** Progress updates posted from the admin for a campaign (newest first). */
export async function getCampaignUpdates(slug: string): Promise<CampaignUpdate[]> {
  "use cache";
  cacheTag(PROJECTS_TAG);
  cacheLife("hours");
  if (!supabaseConfigured()) return [];
  try {
    const db = createSupabaseAdmin();
    const { data: p } = await db.from("projects").select("id").eq("slug", slug).in("status", PUBLIC_CAMPAIGN_STATUSES).maybeSingle();
    if (!p) return [];
    const { data } = await db.from("campaign_updates").select("id, title, body, created_at").eq("project_id", p.id).order("created_at", { ascending: false }).limit(30);
    return (data ?? []) as CampaignUpdate[];
  } catch (err) {
    console.error("[campaigns] updates failed:", err instanceof Error ? err.message : err);
    return [];
  }
}
