import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCustomPages } from "@/lib/content/public";
import { entryMetadata, PLACEHOLDER_SLUG } from "@/lib/page-route";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { RichText } from "@/components/ui/rich-text";
import { ButtonLink } from "@/components/ui/button";
import { RESERVED_SLUGS } from "@/lib/content/collections";
import { getLocale } from "@/i18n/server";

/** Pages created in Admin → Pages & Content → Custom pages, served at /<slug>. */
export async function generateStaticParams() {
  const pages = await getCustomPages();
  return pages.length ? pages.map((p) => ({ slug: p.slug })) : [{ slug: PLACEHOLDER_SLUG }];
}

async function find(slug: string) {
  if (RESERVED_SLUGS.has(slug)) return undefined;
  return (await getCustomPages()).find((p) => p.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/[lang]/[slug]">): Promise<Metadata> {
  const page = await find((await params).slug);
  if (!page) return {};
  return entryMetadata(page.seo, { title: page.title, description: page.intro || page.title, path: `/${page.slug}`, image: page.image, locale: await getLocale() });
}

export default async function CustomPage({ params }: PageProps<"/[lang]/[slug]">) {
  const page = await find((await params).slug);
  if (!page) notFound();
  return (
    <>
      <PageHeader eyebrow={page.eyebrow || page.title} title={page.title} description={page.intro} path={`/${page.slug}`} image={page.image ?? undefined} />
      <PageSection tone="light">
        <RichText html={page.body} className="max-w-3xl" />
        {page.ctas.length > 0 && (
          <div className="mt-12 flex flex-wrap gap-3">
            {page.ctas.map((c, i) => (
              <ButtonLink key={c.href} href={c.href} variant={i === 0 ? "primary" : "ghost-dark"}>
                {c.label}
              </ButtonLink>
            ))}
          </div>
        )}
      </PageSection>
      <PageCta />
    </>
  );
}
