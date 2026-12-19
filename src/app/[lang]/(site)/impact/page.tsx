import { getImpactProjects } from "@/lib/content/public";
import { getHome } from "@/lib/content/store";
import { sectionContent, type ImpactContent } from "@/lib/content/home-schema";
import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { ActivityReport } from "@/components/impact/activity-report";
import { CountUp } from "@/components/home/count-up";
import { ButtonLink } from "@/components/ui/button";
import { getDictionary } from "@/i18n/server";

export const generateMetadata = () => builtInMetadata("impact");

export default async function ImpactPage() {
  const route = await getRoute("impact");
  const [activities, home, t] = await Promise.all([getImpactProjects(), getHome(), getDictionary()]);
  const impactSection = home.sections.find((sec) => sec.type === "impact");
  const impactStats = impactSection ? sectionContent<ImpactContent>(impactSection).stats : [];
  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      {impactStats.length > 0 && (
      <PageSection eyebrow={t.impact.glance} tone="sand">
        <dl className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
          {impactStats.map((stat, i) => (
            <div
              key={`${stat.label}-${i}`}
              data-reveal
              data-reveal-delay={i * 90}
              className="flex flex-col-reverse justify-end border-t border-ink-950/15 py-8"
            >
              <dt className="mt-3 text-sm font-medium tracking-wide text-ink-500 uppercase">{stat.label}</dt>
              <dd className="font-display text-[clamp(3rem,2rem+3vw,5rem)] leading-none text-ink-950">
                <CountUp value={stat.value} prefix={stat.prefix} suffix={stat.suffix} />
              </dd>
            </div>
          ))}
        </dl>
      </PageSection>
      )}

      <PageSection
        id="activities"
        eyebrow={t.impact.reportsEyebrow}
        title={t.impact.reportsTitle}
        intro={t.impact.reportsIntro}
        tone="light"
      >
        <div className="space-y-24 lg:space-y-32">
          {activities.map((a, i) => (
            <ActivityReport key={a.slug} activity={a} flip={i % 2 === 1} href={a.html || a.gallery.length ? `/impact/${a.slug}` : undefined} />
          ))}
        </div>
      </PageSection>

      <PageSection tone="warm">
        <div data-reveal className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-2xl text-lg leading-relaxed text-ink-700">
            {t.impact.privacy}
          </p>
          <ButtonLink href="/transparency" variant="ghost-dark" size="sm">
            {t.impact.transparency}
          </ButtonLink>
        </div>
      </PageSection>

      <PageCta />
    </>
  );
}
