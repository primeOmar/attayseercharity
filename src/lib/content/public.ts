import "server-only";
import { causes as staticCauses, stories as staticStories } from "@/content/home";
import { activities as staticActivities, type Activity } from "@/content/pages";
import { images } from "@/content/images";
import type { BrandTone, Cause, ImageAsset, Story } from "@/types/content";
import { readEntries, type Entry } from "./store";
import type { LinkValue } from "./fields";

/**
 * Collections → the shapes the public components already use. When a
 * collection has nothing live, the original hand-written content is returned.
 */

const img = (v: unknown, fallback: ImageAsset = images.ctaChildren): ImageAsset =>
  v && typeof v === "object" && "src" in v ? (v as ImageAsset) : fallback;
const s = (v: unknown) => (typeof v === "string" ? v : "");

export type Programme = Cause & {
  body?: string;
  objectives?: string[];
  beneficiaries?: string;
  locations?: string[];
  outcomes?: string[];
  featured: boolean;
  seo?: Record<string, unknown>;
};

export async function getPrograms(): Promise<Programme[]> {
  const rows = await readEntries("programs");
  if (!rows) return staticCauses.map((c) => ({ ...c, featured: c.active }));
  return rows.map((e) => ({
    slug: e.slug,
    title: e.title,
    summary: s(e.data.summary),
    description: s(e.data.summary),
    body: s(e.data.description),
    image: img(e.data.image),
    tone: (["red", "green", "gold"].includes(s(e.data.tone)) ? e.data.tone : "green") as BrandTone,
    active: true,
    featured: e.featured,
    highlights: (e.data.highlights as Cause["highlights"]) ?? [],
    objectives: (e.data.objectives as string[]) ?? [],
    beneficiaries: s(e.data.beneficiaries),
    locations: (e.data.locations as string[]) ?? [],
    outcomes: (e.data.outcomes as string[]) ?? [],
    seo: e.seo,
  }));
}

export type Article = Story & { body?: string; author?: string; tags?: string[]; kind?: string; isoDate?: string | null; seo?: Record<string, unknown> };

export async function getArticles(): Promise<Article[]> {
  const rows = await readEntries("news");
  if (!rows) return staticStories.map((st) => ({ ...st }));
  return rows
    .map((e) => {
      const iso = s(e.data.date) || e.published_at?.slice(0, 10) || null;
      return {
        slug: e.slug,
        title: e.title,
        excerpt: s(e.data.excerpt),
        category: s(e.data.category) || "News",
        image: img(e.data.image),
        date: iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : undefined,
        isoDate: iso,
        readingMinutes: Number(e.data.readingMinutes) || 2,
        verified: true,
        body: s(e.data.body),
        author: s(e.data.author),
        tags: (e.data.tags as string[]) ?? [],
        kind: s(e.data.kind),
        featured: e.featured,
        seo: e.seo,
      };
    })
    .sort((a, b) => Number(b.featured) - Number(a.featured) || (b.isoDate ?? "").localeCompare(a.isoDate ?? ""));
}

export type ImpactProject = Activity & {
  gallery: ImageAsset[];
  stats: { label: string; value: string }[];
  reports: { title: string; file: ImageAsset }[];
  stage: string;
  budget?: number | null;
  funding?: number | null;
  currency: string;
  beneficiaries?: number | null;
  html?: string;
  featured: boolean;
  seo?: Record<string, unknown>;
};

export async function getImpactProjects(): Promise<ImpactProject[]> {
  const rows = await readEntries("projects");
  if (!rows) {
    return staticActivities.map((a) => ({ ...a, gallery: [], stats: [], reports: [], stage: "completed", currency: "KES", featured: true }));
  }
  return rows.map((e) => ({
    slug: e.slug,
    title: e.title,
    focus: s(e.data.category),
    date: s(e.data.dateLabel),
    location: s(e.data.location),
    provided: s(e.data.provided),
    reached: s(e.data.reached),
    partner: s(e.data.partner) || undefined,
    body: s(e.data.summary),
    html: s(e.data.body),
    image: img(e.data.image),
    gallery: ((e.data.gallery as ImageAsset[]) ?? []).filter(Boolean),
    stats: (e.data.stats as { label: string; value: string }[]) ?? [],
    reports: ((e.data.reports as { title: string; file: ImageAsset }[]) ?? []).filter((r) => r.file?.src),
    stage: s(e.data.projectStatus) || "completed",
    budget: (e.data.budget as number | null) ?? null,
    funding: (e.data.funding as number | null) ?? null,
    currency: s(e.data.currency) || "KES",
    beneficiaries: (e.data.beneficiaries as number | null) ?? null,
    featured: e.featured,
    seo: e.seo,
  }));
}

export interface PublicEvent {
  id: string;
  slug: string;
  title: string;
  summary: string;
  body: string;
  image: ImageAsset | null;
  startsAt: string;
  endsAt: string | null;
  location: string;
  eventType: string;
  registrationEnabled: boolean;
  capacity: number | null;
  registrationInfo: string;
  eventStatus: string;
  featured: boolean;
  seo: Record<string, unknown>;
}

export async function getEvents(): Promise<PublicEvent[]> {
  const rows = (await readEntries("events")) ?? [];
  return rows
    .map((e: Entry) => ({
      id: e.id,
      slug: e.slug,
      title: e.title,
      summary: s(e.data.summary),
      body: s(e.data.body),
      image: e.data.image ? img(e.data.image) : null,
      startsAt: s(e.data.startsAt),
      endsAt: s(e.data.endsAt) || null,
      location: s(e.data.location),
      eventType: s(e.data.eventType),
      registrationEnabled: Boolean(e.data.registrationEnabled),
      capacity: (e.data.capacity as number | null) ?? null,
      registrationInfo: s(e.data.registrationInfo),
      eventStatus: s(e.data.eventStatus) || "scheduled",
      featured: e.featured,
      seo: e.seo,
    }))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export interface Testimonial {
  id: string;
  name: string;
  quote: string;
  role: string;
  photo: ImageAsset | null;
  featured: boolean;
}

export async function getTestimonials(): Promise<Testimonial[]> {
  const rows = (await readEntries("testimonials")) ?? [];
  return rows
    .filter((e) => e.data.consent === true)
    .map((e) => ({
      id: e.id,
      name: e.title,
      quote: s(e.data.quote),
      role: s(e.data.role),
      photo: e.data.photo ? img(e.data.photo) : null,
      featured: e.featured,
    }));
}

export interface Partner {
  id: string;
  name: string;
  logo: ImageAsset | null;
  website: string;
  description: string;
  kind: string;
  featured: boolean;
}

export async function getPartners(): Promise<Partner[]> {
  const rows = (await readEntries("partners")) ?? [];
  return rows.map((e) => ({
    id: e.id,
    name: e.title,
    logo: e.data.logo ? img(e.data.logo) : null,
    website: s(e.data.website),
    description: s(e.data.description),
    kind: s(e.data.kind) || "partner",
    featured: e.featured,
  }));
}

export interface CustomPage {
  slug: string;
  title: string;
  eyebrow: string;
  intro: string;
  image: ImageAsset | null;
  body: string;
  ctas: LinkValue[];
  seo: Record<string, unknown>;
  updatedAt: string;
}

export async function getCustomPages(): Promise<CustomPage[]> {
  const rows = (await readEntries("pages")) ?? [];
  return rows.map((e) => ({
    slug: e.slug,
    title: e.title,
    eyebrow: s(e.data.eyebrow),
    intro: s(e.data.intro),
    image: e.data.image ? img(e.data.image) : null,
    body: s(e.data.body),
    ctas: (e.data.ctas as LinkValue[]) ?? [],
    seo: e.seo,
    updatedAt: e.updated_at,
  }));
}
