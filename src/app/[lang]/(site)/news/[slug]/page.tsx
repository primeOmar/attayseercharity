import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, Clock } from "lucide-react";
import { getArticles } from "@/lib/content/public";
import { entryMetadata, getRoute, PLACEHOLDER_SLUG } from "@/lib/page-route";
import { getDictionary, getLocale } from "@/i18n/server";
import { localizeHref } from "@/i18n/config";
import { JsonLd, absoluteUrl } from "@/lib/seo";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { RichText } from "@/components/ui/rich-text";

export async function generateStaticParams() {
  const list = (await getArticles()).filter((a) => a.body);
  return list.length ? list.map((a) => ({ slug: a.slug })) : [{ slug: PLACEHOLDER_SLUG }];
}

async function find(slug: string) {
  return (await getArticles()).find((a) => a.slug === slug && a.body);
}

export async function generateMetadata({ params }: PageProps<"/[lang]/news/[slug]">): Promise<Metadata> {
  const a = await find((await params).slug);
  if (!a) return {};
  return entryMetadata(a.seo, { title: a.title, description: a.excerpt, path: `/news/${a.slug}`, image: a.image, type: "article", locale: await getLocale() });
}

export default async function ArticlePage({ params }: PageProps<"/[lang]/news/[slug]">) {
  const a = await find((await params).slug);
  if (!a) notFound();
  const path = `/news/${a.slug}`;
  const [t, list, locale] = await Promise.all([getDictionary(), getRoute("news"), getLocale()]);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: a.title,
          description: a.excerpt,
          image: absoluteUrl(a.image.src),
          ...(a.isoDate ? { datePublished: a.isoDate } : {}),
          ...(a.author ? { author: { "@type": "Person", name: a.author } } : {}),
          mainEntityOfPage: absoluteUrl(localizeHref(path, locale)),
          inLanguage: locale,
        }}
      />
      <PageHeader
        eyebrow={a.category}
        title={a.title}
        description={a.excerpt}
        path={path}
        image={a.image}
        crumbs={[
          { name: t.common.home, path: "/" },
          { name: list.eyebrow, path: list.path },
          { name: a.title, path },
        ]}
      />
      <PageSection tone="light">
        <article className="mx-auto max-w-3xl">
          <p className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-500">
            {a.date && (
              <span className="inline-flex items-center gap-2">
                <CalendarDays aria-hidden="true" className="size-4" /> {a.date}
              </span>
            )}
            <span className="inline-flex items-center gap-2">
              <Clock aria-hidden="true" className="size-4" /> {t.common.minRead(a.readingMinutes)}
            </span>
            {a.author && <span>{t.news.by(a.author)}</span>}
          </p>
          <RichText html={a.body ?? ""} className="mt-10" />
          {a.tags?.length ? (
            <ul className="mt-12 flex flex-wrap gap-2">
              {a.tags.map((t) => (
                <li key={t} className="rounded-pill bg-ink-950/5 px-3 py-1 text-sm text-ink-700">
                  {t}
                </li>
              ))}
            </ul>
          ) : null}
        </article>
      </PageSection>
      <PageCta />
    </>
  );
}
