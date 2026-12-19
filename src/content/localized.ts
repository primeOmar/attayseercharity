/**
 * Built-in content in a given language. Components that render hand-written
 * content call `builtIn(locale)` instead of importing content/home.ts etc.
 * directly, so the Arabic site shows content/ar.ts.
 */
import type { Locale } from "@/i18n/config";
import * as home from "./home";
import * as pages from "./pages";
import * as siteModule from "./site";
import { routes } from "./routes";
import * as ar from "./ar";
import { withArabicAlts } from "./images-ar";

interface SiteText {
  name: string;
  tagline: string;
  description: string;
  region: string;
  address: string;
  legal: { structure: string; authority: string; incorporated: string };
  leadership: { name: string; role: string }[];
}

const enContent = {
  site: {
    name: siteModule.site.name,
    tagline: siteModule.site.tagline,
    description: siteModule.site.description,
    region: siteModule.site.region,
    address: siteModule.site.contact.address,
    legal: siteModule.site.legal,
    leadership: siteModule.site.leadership.map((l) => ({ name: l.name, role: l.role })),
  } as SiteText,
  hero: home.hero,
  mission: home.mission,
  impactStats: home.impactStats,
  causes: home.causes,
  campaigns: home.campaigns,
  stories: home.stories,
  donationProcess: home.donationProcess,
  volunteer: home.volunteer,
  transparency: home.transparency,
  finalCta: home.finalCta,
  about: pages.about,
  activities: pages.activities,
  getInvolved: pages.getInvolved,
  privacy: pages.privacy,
  mainNav: siteModule.mainNav,
  secondaryNav: siteModule.secondaryNav,
  footerNav: siteModule.footerNav,
  routes,
};

export type BuiltInContent = typeof enContent;

const arContent: BuiltInContent = withArabicAlts({
  site: ar.siteText,
  hero: ar.hero as unknown as BuiltInContent["hero"],
  mission: ar.mission,
  impactStats: ar.impactStats,
  causes: ar.causes,
  campaigns: ar.campaigns,
  stories: ar.stories,
  donationProcess: ar.donationProcess,
  volunteer: ar.volunteer,
  transparency: ar.transparency,
  finalCta: ar.finalCta,
  about: ar.about,
  activities: ar.activities,
  getInvolved: ar.getInvolved,
  privacy: ar.privacy,
  mainNav: ar.mainNav,
  secondaryNav: ar.secondaryNav,
  footerNav: ar.footerNav,
  routes: ar.routes,
});

export function builtIn(locale: Locale): BuiltInContent {
  return locale === "ar" ? arContent : enContent;
}
