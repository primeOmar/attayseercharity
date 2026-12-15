import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { getCampaigns } from "@/lib/campaigns";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { CampaignCard } from "@/components/campaigns/campaign-card";

export const generateMetadata = () => builtInMetadata("campaigns");

export default async function InitiativesPage() {
  const route = await getRoute("campaigns");
  // Cached + tagged: refreshes the moment a project is published.
  const campaigns = await getCampaigns();
  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      <PageSection
        eyebrow="Coming up"
        intro="These initiatives depend on the support of individuals, institutions and partners. Give online to the one you care about most, or contact us about larger arrangements."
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

      <PageCta title="Help make the next initiative happen." />
    </>
  );
}
