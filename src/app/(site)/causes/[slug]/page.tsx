import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCampaigns } from "@/lib/campaigns";
import { getPrograms } from "@/lib/content/public";
import { routes } from "@/content/routes";
import { entryMetadata } from "@/lib/page-route";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { ProgrammeHighlights } from "@/components/programmes/programme-highlights";
import { RichText } from "@/components/ui/rich-text";

export async function generateStaticParams() {
  return (await getPrograms()).map((c) => ({ slug: c.slug }));
}

async function find(slug: string) {
  return (await getPrograms()).find((c) => c.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/causes/[slug]">): Promise<Metadata> {
  const cause = await find((await params).slug);
  if (!cause) return {};
  return entryMetadata(cause.seo, { title: cause.title, description: cause.summary, path: `/causes/${cause.slug}`, image: cause.image });
}

export default async function ProgrammePage({ params }: PageProps<"/causes/[slug]">) {
  const cause = await find((await params).slug);
  if (!cause) notFound();
  const related = (await getCampaigns()).filter((c) => c.causeSlug === cause.slug);
  const path = `/causes/${cause.slug}`;
  const lists = [
    { title: "Objectives", items: cause.objectives ?? [] },
    { title: "Outcomes", items: cause.outcomes ?? [] },
  ].filter((l) => l.items.length);

  return (
    <>
      <PageHeader
        eyebrow={cause.title}
        title={cause.summary}
        path={path}
        image={cause.image}
        crumbs={[
          { name: "Home", path: "/" },
          { name: routes.causes.eyebrow, path: routes.causes.path },
          { name: cause.title, path },
        ]}
      />

      <PageSection tone="light">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div data-reveal className="min-w-0 lg:col-span-7">
            {cause.body ? (
              <RichText html={cause.body} />
            ) : (
              <p className="text-xl leading-relaxed text-ink-800">{cause.description}</p>
            )}
            {(cause.beneficiaries || cause.locations?.length) && (
              <dl className="mt-10 divide-y divide-ink-950/10 border-y border-ink-950/10">
                {cause.beneficiaries && (
                  <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                    <dt className="text-sm font-medium tracking-wide text-ink-500 uppercase">Who it serves</dt>
                    <dd>{cause.beneficiaries}</dd>
                  </div>
                )}
                {cause.locations?.length ? (
                  <div className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                    <dt className="text-sm font-medium tracking-wide text-ink-500 uppercase">Where</dt>
                    <dd>{cause.locations.join(", ")}</dd>
                  </div>
                ) : null}
              </dl>
            )}
          </div>
          <div className="space-y-6 lg:col-span-5">
            {cause.highlights?.length ? (
              <div data-reveal className="rounded-photo bg-ivory-200 p-7">
                <h2 className="eyebrow mb-5 text-ink-500">Recent & upcoming</h2>
                <ProgrammeHighlights cause={cause} />
              </div>
            ) : null}
            {lists.map((l) => (
              <div key={l.title} data-reveal className="rounded-photo border border-ink-950/10 p-7">
                <h2 className="eyebrow mb-4 text-ink-500">{l.title}</h2>
                <ul className="list-disc space-y-2 pl-5 text-ink-800">
                  {l.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </PageSection>

      {related.length > 0 && (
        <PageSection eyebrow="Campaigns" title={`Get involved in ${cause.title.toLowerCase()}.`} tone="dark">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((c) => (
              <CampaignCard key={c.slug} campaign={c} />
            ))}
          </div>
        </PageSection>
      )}

      <PageCta />
    </>
  );
}
