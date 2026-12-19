import type { Metadata } from "next";
import { Link } from "@/i18n/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { getCampaign, getCampaignUpdates, getCampaigns } from "@/lib/campaigns";
import { RichText } from "@/components/ui/rich-text";
import { formatEventDate } from "@/lib/dates";
import { getRoute, PLACEHOLDER_SLUG } from "@/lib/page-route";
import { getPrograms } from "@/lib/content/public";
import { getDictionary, getLocale } from "@/i18n/server";
import { languageAlternates } from "@/lib/seo";
import { pageMetadata } from "@/lib/seo";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { FundingProgress, hasFunding, supportHref } from "@/components/campaigns/campaign-card";
import { SampleBadge } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";

export async function generateStaticParams() {
  const list = (await getCampaigns()).map((c) => ({ slug: c.slug }));
  return list.length ? list : [{ slug: PLACEHOLDER_SLUG }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/campaigns/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const campaign = await getCampaign(slug);
  if (!campaign) return {};
  const seo = (campaign.seo ?? {}) as { title?: string; description?: string; ogImage?: { src: string; alt: string; width: number; height: number } | null; noindex?: boolean; canonical?: string };
  const locale = await getLocale();
  const meta = pageMetadata({
    locale,
    title: seo.title || campaign.title,
    description: seo.description || campaign.summary,
    path: `/campaigns/${campaign.slug}`,
    image: seo.ogImage ?? campaign.image,
    noIndex: !campaign.verified || seo.noindex,
  });
  if (seo.canonical) meta.alternates = { ...languageAlternates(`/campaigns/${campaign.slug}`, locale), canonical: seo.canonical };
  return meta;
}

export default async function InitiativePage({ params }: PageProps<"/[lang]/campaigns/[slug]">) {
  const { slug } = await params;
  const campaign = await getCampaign(slug);
  if (!campaign) notFound();
  const [programmes, t, list, locale] = await Promise.all([getPrograms(), getDictionary(), getRoute("campaigns"), getLocale()]);
  const cause = programmes.find((c) => c.slug === campaign.causeSlug);
  const path = `/campaigns/${campaign.slug}`;
  const updates = campaign.fromDb ? await getCampaignUpdates(campaign.slug) : [];
  const closed = campaign.status === "completed";

  return (
    <>
      <PageHeader
        eyebrow={campaign.title}
        title={campaign.title}
        description={campaign.summary}
        path={path}
        image={campaign.image}
        crumbs={[
          { name: t.common.home, path: "/" },
          { name: list.eyebrow, path: list.path },
          { name: campaign.title, path },
        ]}
      >
        {campaign.when && (
          <p className="mt-8 inline-flex items-center gap-2 rounded-pill border border-gold-500/40 bg-gold-500/10 px-4 py-2 text-sm text-gold-300">
            <CalendarDays aria-hidden="true" className="size-4" />
            {t.campaigns.plannedFor(campaign.when)}
          </p>
        )}
      </PageHeader>

      <PageSection tone="light">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div data-reveal className="lg:col-span-7">
            {!campaign.verified && <SampleBadge tone="light" className="mb-6">{t.campaigns.sample}</SampleBadge>}
            {campaign.status === "paused" && <p className="mb-6 rounded-xl bg-gold-500/15 px-4 py-3 text-ink-800">{t.campaigns.paused}</p>}
            {closed && <p className="mb-6 rounded-xl bg-green-700/10 px-4 py-3 text-ink-800">{t.campaigns.completed}</p>}
            {campaign.body ? (
              campaign.body.includes("<") ? (
                <RichText html={campaign.body} className="text-lg" />
              ) : (
                <div className="space-y-5 text-lg leading-relaxed text-ink-800">
                  {campaign.body.split(/\n{2,}/).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              )
            ) : (
              <p className="text-xl leading-relaxed text-ink-800">{campaign.summary}</p>
            )}
            {hasFunding(campaign) && (
              <div className="mt-8">
                <FundingProgress campaign={campaign} tone="light" />
              </div>
            )}
            {campaign.fromDb && (campaign.donors ?? 0) > 0 && (
              <p className="mt-4 text-sm text-ink-600">
                {t.campaigns.donorsGiven(campaign.donors ?? 0)}
              </p>
            )}
            {!closed && (
              <ButtonLink href={supportHref(campaign)} variant="solid-dark" className="mt-8">
                {campaign.ctaLabel || t.campaigns.donateTo}
              </ButtonLink>
            )}
            <p className="mt-4 text-sm text-ink-500">
              {t.campaigns.institution}{" "}
              <Link href={`/contact?about=${campaign.slug}`} className="underline underline-offset-4 hover:text-green-700">
                {t.common.contactUs}
              </Link>
              .
            </p>
          </div>
          {cause && (
            <aside data-reveal className="rounded-photo bg-ivory-200 p-7 lg:col-span-5">
              <p className="eyebrow text-ink-500">{t.campaigns.partOf}</p>
              <p className="mt-3 font-display text-3xl leading-tight">{cause.title}</p>
              <p className="mt-3 leading-relaxed text-ink-700">{cause.summary}</p>
              <Link href={`/causes/${cause.slug}`} className="mt-5 inline-block font-medium underline underline-offset-4 hover:text-green-700">
                {t.campaigns.aboutProgramme}
              </Link>
            </aside>
          )}
        </div>
      </PageSection>

      {(campaign.gallery?.length ?? 0) > 0 && (
        <PageSection tone="light">
          <h2 className="font-display text-3xl">{t.campaigns.photos}</h2>
          <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
            {campaign.gallery!.map((img, i) => (
              <li key={img.src + i} className="overflow-hidden rounded-photo">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.src} alt={img.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
              </li>
            ))}
          </ul>
        </PageSection>
      )}

      {updates.length > 0 && (
        <PageSection tone="light">
          <h2 className="font-display text-3xl">{t.campaigns.updates}</h2>
          <ol className="mt-8 space-y-8 border-s border-ink-900/10 ps-6">
            {updates.map((u) => (
              <li key={u.id}>
                <p className="text-sm text-ink-500">{formatEventDate(u.created_at, null, locale)}</p>
                <h3 className="mt-1 text-xl font-medium">{u.title}</h3>
                <div className="mt-2 space-y-3 leading-relaxed text-ink-700">
                  {u.body.split(/\n{2,}/).map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </PageSection>
      )}

      <PageCta />
    </>
  );
}
