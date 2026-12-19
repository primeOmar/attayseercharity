import type { MetadataRoute } from "next";
import { routes } from "@/content/routes";
import { absoluteUrl } from "@/lib/seo";
import { getDocument, getPageMeta } from "@/lib/content/store";
import { getArticles, getCustomPages, getEvents, getImpactProjects, getPrograms } from "@/lib/content/public";
import { getCampaigns } from "@/lib/campaigns";
import type { BuiltInPageKey } from "@/lib/content/documents";
import { defaultLocale, localizeHref, locales } from "@/i18n/config";

const hidden = (seo: unknown) => Boolean((seo as { noindex?: boolean } | undefined)?.noindex);

/**
 * Finished, indexable pages: built-in routes (minus any marked “hide from
 * search engines” in the dashboard) plus published programmes, projects,
 * campaigns, news, events and custom pages from the CMS. Every page is listed
 * in each language, with hreflang alternates linking the versions.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seo = (await getDocument("seo")) as { indexing?: boolean };
  if (seo.indexing === false) return [];

  const keys = (Object.keys(routes) as BuiltInPageKey[]).filter((k) => routes[k].path !== "/login");
  const metas = await Promise.all(keys.map(async (k) => ({ key: k, meta: await getPageMeta(k) })));
  const [programs, projects, campaigns, articles, events, pages] = await Promise.all([
    getPrograms(defaultLocale),
    getImpactProjects(defaultLocale),
    getCampaigns(defaultLocale),
    getArticles(defaultLocale),
    getEvents(defaultLocale),
    getCustomPages(defaultLocale),
  ]);

  const languages = (path: string) => ({
    languages: { ...Object.fromEntries(locales.map((l) => [l, absoluteUrl(localizeHref(path, l))])), "x-default": absoluteUrl(path) },
  });
  const entry = (path: string, priority = 0.6, lastModified?: string | null, changeFrequency: "weekly" | "monthly" = "monthly"): MetadataRoute.Sitemap =>
    locales.map((l) => ({
      url: absoluteUrl(localizeHref(path, l)),
      changeFrequency,
      priority,
      alternates: languages(path),
      ...(lastModified ? { lastModified } : {}),
    }));

  return [
    ...entry("/", 1, null, "weekly"),
    ...metas.filter((m) => routes[m.key].ready && !m.meta.noindex).flatMap((m) => entry(routes[m.key].path, 0.7)),
    ...programs.filter((p) => !hidden(p.seo)).flatMap((p) => entry(`/causes/${p.slug}`)),
    ...projects.filter((p) => !hidden(p.seo)).flatMap((p) => entry(`/impact/${p.slug}`)),
    ...campaigns.filter((c) => c.verified && !hidden(c.seo)).flatMap((c) => entry(`/campaigns/${c.slug}`, 0.7, c.publishedAt)),
    ...articles.filter((a) => a.body && !hidden(a.seo)).flatMap((a) => entry(`/news/${a.slug}`, 0.5, a.isoDate)),
    ...events.filter((e) => !hidden(e.seo)).flatMap((e) => entry(`/events/${e.slug}`, 0.5)),
    ...pages.filter((p) => !hidden(p.seo)).flatMap((p) => entry(`/${p.slug}`, 0.5, p.updatedAt)),
  ];
}
