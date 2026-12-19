import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { getImpactProjects } from "@/lib/content/public";
import { entryMetadata, getRoute } from "@/lib/page-route";
import { getDictionary, getLocale } from "@/i18n/server";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { RichText } from "@/components/ui/rich-text";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { CurrencyCode } from "@/types/content";

export async function generateStaticParams() {
  return (await getImpactProjects()).map((p) => ({ slug: p.slug }));
}

async function find(slug: string) {
  return (await getImpactProjects()).find((p) => p.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/[lang]/impact/[slug]">): Promise<Metadata> {
  const p = await find((await params).slug);
  if (!p) return {};
  return entryMetadata(p.seo, { title: p.title, description: p.body.slice(0, 160), path: `/impact/${p.slug}`, image: p.image, type: "article", locale: await getLocale() });
}

export default async function ImpactProjectPage({ params }: PageProps<"/[lang]/impact/[slug]">) {
  const p = await find((await params).slug);
  if (!p) notFound();
  const path = `/impact/${p.slug}`;
  const [dict, list] = await Promise.all([getDictionary(), getRoute("impact")]);
  const t = dict.impact;
  const cur = (p.currency === "USD" ? "USD" : "KES") as CurrencyCode;
  const facts = [
    { label: t.facts.stage, value: t.stages[p.stage] ?? p.stage },
    { label: t.facts.focus, value: p.focus },
    { label: t.facts.date, value: p.date },
    { label: t.facts.location, value: p.location },
    { label: t.facts.provided, value: p.provided },
    { label: t.facts.reached, value: p.reached },
    { label: t.facts.beneficiaries, value: p.beneficiaries ? formatNumber(p.beneficiaries) : "" },
    { label: t.facts.partner, value: p.partner ?? "" },
    { label: t.facts.budget, value: p.budget ? formatCurrency(p.budget, cur) : "" },
    { label: t.facts.funding, value: p.funding ? formatCurrency(p.funding, cur) : "" },
  ].filter((f) => f.value);

  return (
    <>
      <PageHeader
        eyebrow={p.focus || t.project}
        title={p.title}
        description={p.body}
        path={path}
        image={p.image}
        crumbs={[
          { name: dict.common.home, path: "/" },
          { name: list.eyebrow, path: list.path },
          { name: p.title, path },
        ]}
      />

      {p.stats.length > 0 && (
        <PageSection tone="sand">
          <dl className="grid grid-cols-2 gap-x-10 lg:grid-cols-4">
            {p.stats.map((s) => (
              <div key={s.label} className="flex flex-col-reverse justify-end border-t border-ink-950/15 py-8">
                <dt className="mt-3 text-sm font-medium tracking-wide text-ink-500 uppercase">{s.label}</dt>
                <dd className="font-display text-[clamp(2.5rem,2rem+2vw,4rem)] leading-none">{s.value}</dd>
              </div>
            ))}
          </dl>
        </PageSection>
      )}

      <PageSection tone="light">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="min-w-0 lg:col-span-7">
            {p.html ? <RichText html={p.html} /> : <p className="text-xl leading-relaxed text-ink-800">{p.body}</p>}
          </div>
          <aside className="lg:col-span-5">
            <dl className="divide-y divide-ink-950/10 border-y border-ink-950/10">
              {facts.map((f) => (
                <div key={f.label} className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-6">
                  <dt className="text-sm font-medium tracking-wide text-ink-500 uppercase">{f.label}</dt>
                  <dd className="leading-relaxed">{f.value}</dd>
                </div>
              ))}
            </dl>
            {p.reports.length > 0 && (
              <ul className="mt-8 space-y-2">
                {p.reports.map((r) => (
                  <li key={r.file.src}>
                    <a href={r.file.src} className="flex items-center gap-3 rounded-lg border border-ink-950/10 p-4 hover:border-green-700">
                      <FileText aria-hidden="true" className="size-5 shrink-0 text-green-700" />
                      <span className="font-medium">{r.title}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </PageSection>

      {p.gallery.length > 0 && (
        <PageSection eyebrow={t.gallery} tone="warm">
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {p.gallery.map((g, i) => (
              <li key={`${g.src}-${i}`} className="relative aspect-[4/3] overflow-hidden rounded-photo">
                <Photo image={g} alt={g.alt} fill sizes="(min-width: 1024px) 30vw, 50vw" className="object-cover" />
              </li>
            ))}
          </ul>
        </PageSection>
      )}

      <PageCta />
    </>
  );
}
