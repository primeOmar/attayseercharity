import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { getCampaigns } from "@/lib/campaigns";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { getDictionary } from "@/i18n/server";

export const generateMetadata = () => builtInMetadata("campaigns");

export default async function InitiativesPage() {
  const route = await getRoute("campaigns");
  // Cached + tagged: refreshes the moment a project is published.
  const [campaigns, t] = await Promise.all([getCampaigns(), getDictionary()]);
  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      <PageSection
        eyebrow={t.campaigns.comingUp}
        intro={t.campaigns.intro}
        tone="warm"
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c, i) => (
            <div key={c.slug} data-reveal data-reveal-delay={i * 100}>
              <CampaignCard campaign={c} className="h-full" />
            </div>
          ))}
        </div>
      </PageSection>

      <PageCta title={t.campaigns.cta} />
    </>
  );
}
