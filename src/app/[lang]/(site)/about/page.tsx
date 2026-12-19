import { getDocument } from "@/lib/content/store";
import { getLeadership, getPrograms } from "@/lib/content/public";
import { getDictionary, getLocale } from "@/i18n/server";
import { builtIn } from "@/content/localized";
import type { ImageAsset } from "@/types/content";
import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { Photo } from "@/components/ui/photo";
import { site } from "@/content/site";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/primitives";
import { pad2 } from "@/lib/utils";

export const generateMetadata = () => builtInMetadata("about");

export default async function AboutPage() {
  const route = await getRoute("about");
  const [doc, causes, leadership, t, locale] = await Promise.all([getDocument("about"), getPrograms(), getLeadership(), getDictionary(), getLocale()]);
  const about = { ...doc, image: doc.image as ImageAsset };
  const words = builtIn(locale).site;
  const legal = [
    { label: t.legal.registeredName, value: words.name },
    { label: t.legal.structure, value: words.legal.structure },
    { label: t.legal.registrationNo, value: site.registration },
    { label: t.legal.incorporated, value: words.legal.incorporated },
    { label: t.legal.purpose, value: t.legal.purposeValue },
    { label: t.legal.office, value: words.address },
  ];

  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      {/* Who we are */}
      <PageSection eyebrow={t.about.whoWeAre} tone="light">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="space-y-6 text-xl leading-relaxed text-ink-800 lg:col-span-7">
            {about.intro.map((p) => (
              <p key={p} data-reveal>
                {p}
              </p>
            ))}
            {locale === "ar" ? (
              <p data-reveal lang="en" dir="ltr" className="pt-2 font-display text-2xl text-green-700">
                {site.name}
              </p>
            ) : (
              <p data-reveal lang="ar" dir="rtl" className="pt-2 font-display text-3xl text-green-700">
                {site.nameArabic}
              </p>
            )}
          </div>
          <div data-reveal="image" className="relative isolate aspect-[4/5] overflow-hidden rounded-photo lg:col-span-5">
            <Photo image={about.image} alt={about.image.alt} fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
          </div>
        </div>
      </PageSection>

      {/* Vision & mission */}
      <PageSection tone="dark">
        <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
          {[
            { label: t.about.vision, text: about.vision },
            { label: t.about.mission, text: about.mission },
          ].map((b, i) => (
            <div key={b.label} data-reveal data-reveal-delay={i * 120}>
              <Eyebrow>{b.label}</Eyebrow>
              <p className="mt-6 font-display text-[clamp(1.75rem,1.3rem+1.6vw,2.75rem)] leading-[1.12] text-ivory-50">{b.text}</p>
            </div>
          ))}
        </div>
      </PageSection>

      {/* Values */}
      <PageSection eyebrow={t.about.valuesEyebrow} title={t.about.valuesTitle} tone="warm">
        <ul className="grid grid-cols-2 gap-x-8 sm:grid-cols-3">
          {about.values.map((v, i) => (
            <li key={v} data-reveal data-reveal-delay={i * 70} className="border-t border-ink-950/15 py-7">
              <span className="eyebrow text-red-600 tabular-nums">{pad2(i + 1)}</span>
              <p className="mt-3 font-display text-[clamp(1.6rem,1.2rem+1.2vw,2.4rem)] leading-tight">{v}</p>
            </li>
          ))}
        </ul>
      </PageSection>

      {/* Priorities */}
      <PageSection
        eyebrow={t.about.whatWeDo}
        title={t.about.prioritiesTitle}
        intro={t.about.prioritiesIntro}
        tone="light"
      >
        <ol className="divide-y divide-ink-950/10 border-y border-ink-950/10">
          {causes.map((c, i) => (
            <li key={c.slug} data-reveal className="grid gap-3 py-6 sm:grid-cols-[4rem_1fr_2fr] sm:items-baseline sm:gap-8">
              <span className="eyebrow text-ink-500 tabular-nums">{pad2(i + 1)}</span>
              <h3 className="font-display text-2xl sm:text-3xl">{c.title}</h3>
              <p className="leading-relaxed text-ink-700">{c.summary}</p>
            </li>
          ))}
        </ol>
        <ButtonLink href="/causes" variant="ghost-dark" size="sm" className="mt-10">
          {t.about.explore}
        </ButtonLink>
      </PageSection>

      {/* Governance */}
      <PageSection
        id="governance"
        eyebrow={t.about.governanceEyebrow}
        title={t.about.boardTitle}
        intro={t.about.governanceIntro}
        tone="sand"
      >
        <ul className="mx-auto grid max-w-sm gap-6 sm:max-w-none sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {leadership.map((p, i) => (
            <li
              key={p.name}
              data-reveal
              data-reveal-delay={i * 90}
              className="flex flex-col overflow-hidden rounded-photo bg-ivory-50 shadow-[0_24px_50px_-30px_rgb(11_10_8/0.3)]"
            >
              {p.photo ? (
                <div className="relative isolate aspect-[4/5] overflow-hidden bg-ink-950/5">
                  <Photo
                    image={p.photo}
                    alt={p.photo.alt || p.name}
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 24rem"
                    className="object-cover object-top"
                  />
                </div>
              ) : (
                <div className="px-7 pt-7">
                  <span
                    aria-hidden="true"
                    className="grid size-14 place-items-center rounded-full bg-green-metal font-display text-xl text-ivory-50"
                  >
                    {initials(p.name)}
                  </span>
                </div>
              )}
              <div className="p-6 sm:p-7">
                <p className="font-display text-2xl leading-tight">{p.name}</p>
                <p className="mt-1 text-sm font-medium tracking-wide text-green-700 uppercase">{p.role}</p>
              </div>
            </li>
          ))}
        </ul>
      </PageSection>

      {/* Legal identity */}
      <PageSection eyebrow={t.about.legalEyebrow} title={t.about.legalTitle} tone="light">
        <div className="grid gap-12 lg:grid-cols-12">
          <dl className="grid gap-x-10 sm:grid-cols-2 lg:col-span-8">
            {legal.map((row) => (
              <div key={row.label} data-reveal className="border-t border-ink-950/15 py-5">
                <dt className="text-sm font-medium tracking-wide text-ink-500 uppercase">{row.label}</dt>
                <dd className="mt-2 text-lg">{row.value}</dd>
              </div>
            ))}
          </dl>
          <div data-reveal className="lg:col-span-4">
            <p className="text-lg leading-relaxed text-ink-700">{about.commitment}</p>
            <ButtonLink href="/transparency" variant="solid-dark" size="sm" className="mt-8">
              {t.about.transparency}
            </ButtonLink>
          </div>
        </div>
      </PageSection>

      <PageCta />
    </>
  );
}

function initials(name: string) {
  return name
    .replace(/^(Dr\.?|د\.)\s*/i, "")
    .replace(/,.*$/, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
}
