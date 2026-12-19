import { getCampaigns } from "@/lib/campaigns";
import type { CampaignsContent } from "@/lib/content/home-schema";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow, SampleBadge, SplitLines } from "@/components/ui/primitives";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { HorizontalItem, HorizontalScroll } from "./horizontal-scroll";
import { getDictionary } from "@/i18n/server";

export async function FeaturedCampaigns({ content }: { content: CampaignsContent }) {
  const [all, t] = await Promise.all([getCampaigns(), getDictionary()]);
  const featured = all.filter((c) => c.featured);
  const unverified = featured.some((c) => !c.verified);

  return (
    <section aria-labelledby="campaigns-title" className="overflow-x-clip bg-ivory-50 pt-[var(--spacing-section)] pb-[calc(var(--spacing-section)*0.6)] text-ink-950">
      <div className="container-site mb-10 grid gap-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Eyebrow tone="red">{content.eyebrow}</Eyebrow>
          <h2 id="campaigns-title" data-reveal="lines" className="mt-6 font-display text-display-md">
            <SplitLines lines={content.title} italicLast accent="green" />
          </h2>
        </div>
        <div data-reveal className="flex flex-col items-start gap-5 lg:col-span-5 lg:items-end lg:text-end">
          {unverified && <SampleBadge tone="light">{t.home.campaigns.sample}</SampleBadge>}
          <ButtonLink href="/campaigns" variant="ghost-dark" size="sm">
            {t.home.campaigns.all}
          </ButtonLink>
        </div>
      </div>

      {/* overflow-x-clip (not hidden) on the section keeps the pinned track sticky. */}
      <HorizontalScroll label={content.eyebrow || t.home.campaigns.region}>
        {featured.map((campaign, i) => (
          <HorizontalItem key={campaign.slug}>
            <div data-reveal data-reveal-delay={i * 100} className="h-full">
              <CampaignCard campaign={campaign} className="h-full" />
            </div>
          </HorizontalItem>
        ))}
        <HorizontalItem className="lg:w-[min(30vw,26rem)]">
          <div className="flex h-full flex-col justify-between rounded-photo bg-green-deep p-8 text-ivory-50 sm:p-10" data-surface="dark">
            <p className="eyebrow text-gold-400">{t.home.campaigns.getInvolved}</p>
            <div>
              <p className="mt-10 font-display text-[clamp(2rem,1.5rem+1.6vw,3rem)] leading-[1.05]">
                {content.ctaTitle}
              </p>
              <p className="mt-4 leading-relaxed text-ivory-100/80">
                {content.ctaBody}
              </p>
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href="/donate" size="sm" magnetic>
                {t.home.campaigns.support}
              </ButtonLink>
              <ButtonLink href="/campaigns" variant="outline" size="sm" arrow={false}>
                {t.home.campaigns.all}
              </ButtonLink>
            </div>
          </div>
        </HorizontalItem>
      </HorizontalScroll>
    </section>
  );
}
