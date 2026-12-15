import type { MetadataRoute } from "next";
import { routes } from "@/content/routes";
import { absoluteUrl } from "@/lib/seo";
import { getDocument, getPageMeta } from "@/lib/content/store";
import { getArticles, getCustomPages, getEvents, getImpactProjects, getPrograms } from "@/lib/content/public";
import { getCampaigns } from "@/lib/campaigns";
import type { BuiltInPageKey } from "@/lib/content/documents";

const hidden = (seo: unknown) => Boolean((seo as { noindex?: boolean } | undefined)?.noindex);

/**
 * Finished, indexable pages: built-in routes (minus any marked “hide from
 * search engines” in the dashboard) plus published programmes, projects,
 * campaigns, news, events and custom pages from the CMS.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const seo = (await getDocument("seo")) as { indexing?: boolean };
  if (seo.indexing === false) return [];

  const keys = (Object.keys(routes) as BuiltInPageKey[]).filter((k) => routes[k].path !== "/login");
  const metas = await Promise.all(keys.map(async (k) => ({ key: k, meta: await getPageMeta(k) })));
  const [programs, projects, campaigns, articles, events, pages] = await Promise.all([getPrograms(), getImpactProjects(), getCampaigns(), getArticles(), getEvents(), getCustomPages()]);

  const entry = (path: string, priority = 0.6, lastModified?: string | null): MetadataRoute.Sitemap[number] => ({
    url: absoluteUrl(path),
    changeFrequency: "monthly",
    priority,
    ...(lastModified ? { lastModified } : {}),
  });

  return [
    { url: absoluteUrl("/"), changeFrequency: "weekly", priority: 1 },
    ...metas.filter((m) => routes[m.key].ready && !m.meta.noindex).map((m) => entry(routes[m.key].path, 0.7)),
    ...programs.filter((p) => !hidden(p.seo)).map((p) => entry(`/causes/${p.slug}`)),
    ...projects.filter((p) => !hidden(p.seo)).map((p) => entry(`/impact/${p.slug}`)),
    ...campaigns.filter((c) => c.verified && !hidden(c.seo)).map((c) => entry(`/campaigns/${c.slug}`, 0.7, c.publishedAt)),
    ...articles.filter((a) => a.body && !hidden(a.seo)).map((a) => entry(`/news/${a.slug}`, 0.5, a.isoDate)),
    ...events.filter((e) => !hidden(e.seo)).map((e) => entry(`/events/${e.slug}`, 0.5)),
    ...pages.filter((p) => !hidden(p.seo)).map((p) => entry(`/${p.slug}`, 0.5, p.updatedAt)),
  ];
}
