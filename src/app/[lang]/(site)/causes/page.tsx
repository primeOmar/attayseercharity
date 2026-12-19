import { getPrograms } from "@/lib/content/public";
import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/link";
import { ArrowUpRight } from "lucide-react";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { ProgrammeHighlights } from "@/components/programmes/programme-highlights";
import { cn, pad2 } from "@/lib/utils";
import { getDocument } from "@/lib/content/store";
import { getDictionary } from "@/i18n/server";

export const generateMetadata = () => builtInMetadata("causes");

export default async function ProgrammesPage() {
  const route = await getRoute("causes");
  const [active, about, t] = await Promise.all([getPrograms(), getDocument("about"), getDictionary()]);
  const approach = about.approach as { title: string; body: string }[];

  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      <PageSection
        eyebrow={t.programmes.eyebrow}
        intro={t.programmes.intro}
        tone="light"
      >
        <ol className="space-y-20 lg:space-y-28">
          {active.map((cause, i) => (
            <li key={cause.slug} id={cause.slug} className="grid scroll-mt-28 gap-10 lg:grid-cols-12 lg:items-center lg:gap-16">
              <div
                data-reveal="image"
                className={cn(
                  "relative isolate aspect-[4/3] overflow-hidden rounded-photo lg:col-span-6",
                  i % 2 === 1 && "lg:order-2",
                )}
              >
                <Photo image={cause.image} alt={cause.image.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
              </div>
              <div data-reveal className="lg:col-span-6">
                <span className="eyebrow text-red-600 tabular-nums">{t.programmes.priority(pad2(i + 1))}</span>
                <h2 className="mt-4 font-display text-display-sm">{cause.title}</h2>
                <p className="mt-5 text-lg leading-relaxed text-ink-700">{cause.description}</p>
                <div className="mt-8">
                  <ProgrammeHighlights cause={cause} />
                </div>
                <Link
                  href={`/causes/${cause.slug}`}
                  className="mt-8 inline-flex items-center gap-2 font-medium underline-offset-4 hover:text-green-700 hover:underline"
                >
                  {t.programmes.moreAbout(cause.title)}
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </li>
          ))}
        </ol>
      </PageSection>

      <PageSection eyebrow={t.programmes.approachEyebrow} title={t.programmes.approachTitle} tone="warm">
        <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
          {approach.map((a, i) => (
            <li key={a.title} data-reveal data-reveal-delay={i * 80} className="border-t border-ink-950/15 py-7">
              <h3 className="font-display text-2xl leading-tight">{a.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-700">{a.body}</p>
            </li>
          ))}
        </ul>
      </PageSection>

      <PageCta title={t.programmes.cta} />
    </>
  );
}
