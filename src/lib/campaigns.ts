import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { campaigns as staticCampaigns } from "@/content/home";
import { images } from "@/content/images";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/env";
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
  status: "draft" | "published" | "closed";
  published_at: string | null;
  notified_at: string | null;
}

export type CampaignWithBody = Campaign & { body?: string | null; publishedAt?: string | null; fromDb?: boolean };

export function rowToCampaign(r: ProjectRow): CampaignWithBody {
  const image = (images as Record<string, ImageAsset>)[r.image_key] ?? images.ctaChildren;
  return {
    slug: r.slug,
    title: r.title,
    causeSlug: r.cause_slug,
    summary: r.summary,
    image,
    when: r.when_label ?? undefined,
    goal: r.goal ?? undefined,
    raised: r.raised ?? undefined,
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
export async function getCampaigns(): Promise<CampaignWithBody[]> {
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
        .eq("status", "published")
        .order("published_at", { ascending: false });
      if (error) console.error("[campaigns] load failed:", error.message);
      rows = (data as ProjectRow[] | null) ?? [];
    } catch (err) {
      console.error("[campaigns] load failed", err);
    }
  }
  const fromDb = rows.map(rowToCampaign);
  const dbSlugs = new Set(fromDb.map((c) => c.slug));
  return [...fromDb, ...staticCampaigns.filter((c) => !dbSlugs.has(c.slug))];
}

export async function getCampaign(slug: string) {
  return (await getCampaigns()).find((c) => c.slug === slug);
}
