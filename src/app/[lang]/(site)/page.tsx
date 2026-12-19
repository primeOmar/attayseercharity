import type { Metadata } from "next";
import type { ReactNode } from "react";
import { pageMetadata } from "@/lib/seo";
import { Hero } from "@/components/home/hero";
import { Mission } from "@/components/home/mission";
import { ImpactStats } from "@/components/home/impact-stats";
import { FeaturedCampaigns } from "@/components/home/featured-campaigns";
import { CausesSection } from "@/components/home/causes-section";
import { ImpactStories } from "@/components/home/impact-stories";
import { DonationProcess } from "@/components/home/donation-process";
import { VolunteerSection } from "@/components/home/volunteer-section";
import { TransparencySection } from "@/components/home/transparency-section";
import { FinalCta } from "@/components/home/final-cta";
import { BannerSection, NewsletterSection, PartnersSection, TestimonialsSection } from "@/components/home/cms-sections";
import { SnapSection } from "@/components/layout/snap-section";
import { SectionTransitions } from "@/components/layout/section-transitions";
import { SectionNav } from "@/components/layout/section-nav";
import { PhotoStrip } from "@/components/home/photo-strip";
import { collage } from "@/content/images";
import { getHome, getSettings } from "@/lib/content/store";
import { getArticles, getPartners, getPrograms, getTestimonials } from "@/lib/content/public";
import {
  sectionContent,
  type BannerContent,
  type CampaignsContent,
  type CtaContent,
  type HeadingContent,
  type HeroContent,
  type HomeSection,
  type ImpactContent,
  type MissionContent,
  type NewsletterContent,
  type ProcessContent,
  type StoriesContent,
  type TransparencyContent,
  type VolunteerContent,
} from "@/lib/content/home-schema";
import type { ProcessStep } from "@/types/content";
import { getLocale } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const [settings, locale] = await Promise.all([getSettings(), getLocale()]);
  return {
    ...pageMetadata({ title: `${settings.name} — ${settings.tagline}`, description: settings.description, path: "/", locale }),
    // The root title shouldn't get the "· Site name" template suffix.
    title: { absolute: `${settings.name} — ${settings.tagline}` },
  };
}

/**
 * Homepage, assembled from the sections an editor arranged in
 * Admin → Website → Homepage (order, visibility and content). Until something
 * is published there, this is the original narrative:
 * promise → belief → proof → action → breadth → people → trust → participation → conversion.
 */
export default async function HomePage() {
  const home = await getHome();
  const visible = home.sections.filter((s) => s.visible);
  const needs = new Set(visible.map((s) => s.type));
  const [programmes, articles, testimonials, partners] = await Promise.all([
    needs.has("programmes") ? getPrograms() : [],
    needs.has("stories") ? getArticles() : [],
    needs.has("testimonials") ? getTestimonials() : [],
    needs.has("partners") ? getPartners() : [],
  ]);

  const render = (section: HomeSection): ReactNode => {
    switch (section.type) {
      case "hero":
        return <Hero content={sectionContent<HeroContent>(section)} />;
      case "mission": {
        const c = sectionContent<MissionContent>(section);
        return (
          <>
            <Mission content={c} />
            {c.showPhotos && <PhotoStrip photos={collage} />}
          </>
        );
      }
      case "impact":
        return <ImpactStats content={sectionContent<ImpactContent>(section)} />;
      case "campaigns":
        return <FeaturedCampaigns content={sectionContent<CampaignsContent>(section)} />;
      case "programmes": {
        const featured = programmes.filter((p) => p.featured);
        return <CausesSection content={sectionContent<HeadingContent>(section)} programmes={featured.length ? featured : programmes} />;
      }
      case "stories": {
        const c = sectionContent<StoriesContent>(section);
        return (
          <>
            <ImpactStories content={c} stories={articles} />
            {c.showPhotos && <PhotoStrip photos={[...collage].reverse()} rows={1} className="bg-ivory-50 pt-0" />}
          </>
        );
      }
      case "process": {
        const steps: ProcessStep[] = sectionContent<ProcessContent>(section).steps.map((s, i) => ({ id: `step-${i}`, ...s }));
        return steps.length ? <DonationProcess steps={steps} /> : null;
      }
      case "testimonials":
        return <TestimonialsSection content={sectionContent<HeadingContent>(section)} items={testimonials} />;
      case "partners":
        return <PartnersSection content={sectionContent<{ eyebrow: string; title: string }>(section)} items={partners} />;
      case "volunteer":
        return <VolunteerSection content={sectionContent<VolunteerContent>(section)} />;
      case "transparency":
        return <TransparencySection content={sectionContent<TransparencyContent>(section)} />;
      case "newsletter":
        return <NewsletterSection content={sectionContent<NewsletterContent>(section)} />;
      case "cta":
        return <FinalCta content={sectionContent<CtaContent>(section)} />;
      case "banner":
        return <BannerSection content={sectionContent<BannerContent>(section)} />;
    }
  };

  return (
    <>
      {visible.map((section) => {
        const node = render(section);
        return node ? (
          <SnapSection key={section.id} label={section.label || section.type}>
            {node}
          </SnapSection>
        ) : null;
      })}
      {/* Client-only enhancements: section hand-off motion + side section rail */}
      <SectionTransitions />
      <SectionNav />
    </>
  );
}
