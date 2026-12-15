import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { causes } from "@/content/home";
import { getCampaign, getCampaignUpdates, getCampaigns } from "@/lib/campaigns";
import { RichText } from "@/components/ui/rich-text";
import { formatEventDate } from "@/lib/dates";
import { PLACEHOLDER_SLUG } from "@/lib/page-route";
import { routes } from "@/content/routes";
import { pageMetadata } from "@/lib/seo";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { FundingProgress, hasFunding, supportHref } from "@/components/campaigns/campaign-card";
import { SampleBadge } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";

export async function generateStaticParams() {
  const list = (await getCampaigns()).map((c) => ({ slug: c.slug }));
  return list.length ? list : [{ slug: PLACEHOLDER_SLUG }];
}

export async function generateMetadata({ params }: PageProps<"/campaigns/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const campaign = await getCampaign(slug);
  if (!campaign) return {};
  const seo = (campaign.seo ?? {}) as { title?: string; description?: string; ogImage?: { src: string; alt: string; width: number; height: number } | null; noindex?: boolean; canonical?: string };
  const meta = pageMetadata({
    title: seo.title || campaign.title,
    description: seo.description || campaign.summary,
    path: `/campaigns/${campaign.slug}`,
    image: seo.ogImage ?? campaign.image,
    noIndex: !campaign.verified || seo.noindex,
  });
  if (seo.canonical) meta.alternates = { canonical: seo.canonical };
  return meta;
}

export default async function InitiativePage({ params }: PageProps<"/campaigns/[slug]">) {
  const { slug } = await params;
  const campaign = await getCampaign(slug);
  if (!campaign) notFound();
  const cause = causes.find((c) => c.slug === campaign.causeSlug);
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
          { name: "Home", path: "/" },
          { name: routes.campaigns.eyebrow, path: routes.campaigns.path },
          { name: campaign.title, path },
        ]}
      >
        {campaign.when && (
          <p className="mt-8 inline-flex items-center gap-2 rounded-pill border border-gold-500/40 bg-gold-500/10 px-4 py-2 text-sm text-gold-300">
            <CalendarDays aria-hidden="true" className="size-4" />
            Planned for {campaign.when}
          </p>
        )}
      </PageHeader>

      <PageSection tone="light">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div data-reveal className="lg:col-span-7">
            {!campaign.verified && <SampleBadge tone="light" className="mb-6">Sample campaign — figures for illustration only</SampleBadge>}
            {campaign.status === "paused" && <p className="mb-6 rounded-xl bg-gold-500/15 px-4 py-3 text-ink-800">This campaign is paused for now. Gifts are still welcome and go to the same purpose.</p>}
            {closed && <p className="mb-6 rounded-xl bg-green-700/10 px-4 py-3 text-ink-800">This campaign has been completed. Thank you to everyone who gave.</p>}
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
                {campaign.donors} {campaign.donors === 1 ? "donor has" : "donors have"} given online (verified by our payment provider).
              </p>
            )}
            {!closed && (
              <ButtonLink href={supportHref(campaign)} variant="solid-dark" className="mt-8">
                {campaign.ctaLabel || "Donate to this initiative"}
              </ButtonLink>
            )}
            <p className="mt-4 text-sm text-ink-500">
              Giving as an institution or in kind? <Link href={`/contact?about=${campaign.slug}`} className="underline underline-offset-4 hover:text-green-700">Contact us</Link>.
            </p>
          </div>
          {cause && (
            <aside data-reveal className="rounded-photo bg-ivory-200 p-7 lg:col-span-5">
              <p className="eyebrow text-ink-500">Part of our programme</p>
              <p className="mt-3 font-display text-3xl leading-tight">{cause.title}</p>
              <p className="mt-3 leading-relaxed text-ink-700">{cause.summary}</p>
              <Link href={`/causes/${cause.slug}`} className="mt-5 inline-block font-medium underline underline-offset-4 hover:text-green-700">
                About this programme
              </Link>
            </aside>
          )}
        </div>
      </PageSection>

      {(campaign.gallery?.length ?? 0) > 0 && (
        <PageSection tone="light">
          <h2 className="font-display text-3xl">Photos</h2>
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
          <h2 className="font-display text-3xl">Progress updates</h2>
          <ol className="mt-8 space-y-8 border-l border-ink-900/10 pl-6">
            {updates.map((u) => (
              <li key={u.id}>
                <p className="text-sm text-ink-500">{formatEventDate(u.created_at)}</p>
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
