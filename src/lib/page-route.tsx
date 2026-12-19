import "server-only";
import type { Metadata } from "next";
import { routes } from "@/content/routes";
import type { BuiltInPageKey } from "@/lib/content/documents";
import { getPageMeta } from "@/lib/content/store";
import { pageMetadata } from "@/lib/seo";
import { RichText } from "@/components/ui/rich-text";
import type { ImageAsset } from "@/types/content";
import { getLocale } from "@/i18n/server";
import type { Locale } from "@/i18n/config";

/**
 * Built-in pages read their header, SEO and optional extra content from
 * Admin → Website → Pages (falling back to content/routes.ts).
 */
export async function getRoute(key: BuiltInPageKey) {
  const m = await getPageMeta(key);
  return {
    path: routes[key].path,
    eyebrow: m.eyebrow,
    title: m.title,
    description: m.description,
    image: (m.image as ImageAsset | null) ?? undefined,
    intro: (m.intro as string) ?? "",
  };
}

export async function builtInMetadata(key: BuiltInPageKey): Promise<Metadata> {
  const [m, locale] = await Promise.all([getPageMeta(key), getLocale()]);
  const base = pageMetadata({
    locale,
    title: m.seoTitle || m.eyebrow,
    description: m.seoDescription || m.description,
    path: routes[key].path,
    image: ((m.ogImage ?? m.image) as ImageAsset | null) ?? undefined,
    noIndex: Boolean(m.noindex),
  });
  return m.canonical ? { ...base, alternates: { canonical: m.canonical as string } } : base;
}

/** Optional editor-written content shown under a built-in page's header. */
export function PageIntro({ html }: { html: string }) {
  if (!html?.trim()) return null;
  return (
    <section className="bg-ivory-50 pt-16 text-ink-950 sm:pt-20">
      <div className="container-site">
        <RichText html={html} className="max-w-3xl" />
      </div>
    </section>
  );
}

/** Metadata for a CMS entry page, honouring its SEO panel. */
export function entryMetadata(
  seo: Record<string, unknown> | undefined,
  fallback: { title: string; description: string; path: string; locale: Locale; image?: ImageAsset | null; type?: "website" | "article" },
): Metadata {
  const s = seo ?? {};
  const base = pageMetadata({
    locale: fallback.locale,
    title: (s.title as string) || fallback.title,
    description: (s.description as string) || fallback.description,
    path: fallback.path,
    image: ((s.ogImage as ImageAsset | null) ?? fallback.image) || undefined,
    noIndex: Boolean(s.noindex),
    type: fallback.type,
  });
  return s.canonical ? { ...base, alternates: { canonical: s.canonical as string } } : base;
}

/** With Cache Components, generateStaticParams must return at least one entry. */
export const PLACEHOLDER_SLUG = "__none";
