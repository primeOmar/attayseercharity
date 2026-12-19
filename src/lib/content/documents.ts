/**
 * Site-wide content documents edited in Website Management. Each has a schema
 * and defaults taken from the original hand-written content files, so the site
 * looks identical until an editor publishes a change.
 */
import { footerNav, mainNav, secondaryNav, site } from "@/content/site";
import { routes } from "@/content/routes";
import { about, privacy } from "@/content/pages";
import * as ar from "@/content/ar";
import type { Permission } from "@/lib/admin/permissions";
import type { Field } from "./fields";

export interface DocumentDef {
  key: string;
  label: string;
  description: string;
  permission: Permission;
  fields: Field[];
  defaults: () => Record<string, unknown>;
  /**
   * The built-in Arabic for the translatable fields (content/ar.ts), shown on
   * the Arabic site wherever the English is still the built-in text.
   */
  arDefaults?: () => Record<string, unknown>;
  /** Changes here affect every page — ask for confirmation before publishing. */
  critical?: boolean;
}

const linkList = (name: string, label: string, withDescription = false, max = 10): Field => ({
  name,
  label,
  type: "list",
  itemLabel: "Link",
  titleField: "label",
  max,
  wide: true,
  fields: [
    { name: "label", label: "Label", type: "text", max: 40, required: true },
    { name: "href", label: "Link", type: "url", required: true, placeholder: "/about" },
    ...(withDescription ? [{ name: "description", label: "Description (menu)", type: "text", max: 80 } as Field] : []),
  ],
});

// ── Page headers & SEO for the built-in pages ───────────────────────────────

export const BUILT_IN_PAGES = Object.entries(routes).map(([key, r]) => ({ key, path: r.path, label: r.eyebrow }));
export type BuiltInPageKey = keyof typeof routes;

export const PAGE_FIELDS: Field[] = [
  { name: "eyebrow", label: "Page name (breadcrumb & small heading)", type: "text", max: 60, required: true },
  { name: "title", label: "Headline", type: "text", max: 160, required: true, wide: true },
  { name: "description", label: "Introduction", type: "textarea", max: 400, wide: true },
  { name: "image", label: "Header photo", type: "image" },
  { name: "intro", label: "Extra content below the header (optional)", type: "richtext", max: 30_000, wide: true },
  { name: "seoTitle", label: "Meta title", type: "text", max: 70, hint: "Defaults to the page name." },
  { name: "seoDescription", label: "Meta description", type: "textarea", max: 170, hint: "Defaults to the introduction. 150–160 characters is ideal." },
  { name: "ogImage", label: "Social sharing image", type: "image", hint: "Defaults to the header photo." },
  { name: "noindex", label: "Hide from search engines", type: "boolean" },
  { name: "canonical", label: "Canonical URL (advanced)", type: "url", hint: "Leave empty unless this page duplicates another." },
];

/** Built-in Arabic page header words. */
export function pageArDefaults(key: BuiltInPageKey) {
  const r = ar.routes[key];
  return { eyebrow: r.eyebrow, title: r.title, description: r.description };
}

export function pageDefaults(key: BuiltInPageKey) {
  const r = routes[key];
  return {
    eyebrow: r.eyebrow,
    title: r.title,
    description: r.description,
    image: "image" in r ? (r.image ?? null) : null,
    intro: "",
    seoTitle: "",
    seoDescription: "",
    ogImage: null,
    noindex: !r.ready,
    canonical: "",
  };
}

export const DOCUMENTS = {
  settings: {
    key: "settings",
    label: "Website settings",
    description: "Name, logo, contact details, social links, announcement bar and brand colours.",
    permission: "settings.edit",
    critical: true,
    fields: [
      { name: "name", label: "Website name", type: "text", max: 120, required: true, wide: true },
      { name: "tagline", label: "Tagline", type: "text", max: 160, required: true, wide: true },
      { name: "description", label: "Short description (search & sharing)", type: "textarea", max: 300, wide: true },
      { name: "logo", label: "Logo (light backgrounds)", type: "image", hint: "Leave empty to use the built-in logo." },
      { name: "favicon", label: "Favicon / app icon", type: "image", hint: "Square PNG, at least 512×512." },
      { name: "email", label: "Contact email", type: "email", required: true },
      { name: "phones", label: "Telephone numbers", type: "lines", i18n: false, max: 4, hint: "One per line. The first is shown in the header menu." },
      { name: "address", label: "Physical address", type: "textarea", max: 300, rows: 2 },
      { name: "whatsapp", label: "WhatsApp number", type: "text", i18n: false, max: 20, hint: "International format, e.g. +254726414925. Shows a WhatsApp button." },
      { name: "facebook", label: "Facebook URL", type: "url" },
      { name: "instagram", label: "Instagram URL", type: "url" },
      { name: "x", label: "X (Twitter) URL", type: "url" },
      { name: "linkedin", label: "LinkedIn URL", type: "url" },
      { name: "youtube", label: "YouTube URL", type: "url" },
      { name: "tiktok", label: "TikTok URL", type: "url" },
      { name: "copyright", label: "Copyright line", type: "text", max: 160, hint: "The year is added automatically." },
      { name: "announcementEnabled", label: "Show announcement bar", type: "boolean" },
      { name: "announcementText", label: "Announcement text", type: "text", max: 160, wide: true },
      { name: "announcementLink", label: "Announcement link", type: "link" },
      {
        name: "announcementTone",
        label: "Announcement colour",
        type: "select",
        options: [
          { value: "gold", label: "Gold" },
          { value: "green", label: "Green" },
          { value: "red", label: "Red" },
        ],
      },
      { name: "brandRed", label: "Brand red", type: "text", i18n: false, max: 7, hint: "Hex colour, e.g. #b80205. Leave empty for the default." },
      { name: "brandGold", label: "Brand gold", type: "text", i18n: false, max: 7, hint: "e.g. #f1b10f" },
      { name: "brandGreen", label: "Brand green", type: "text", i18n: false, max: 7, hint: "e.g. #0c5814" },
    ],
    defaults: () => ({
      name: site.name,
      tagline: site.tagline,
      description: site.description,
      logo: null,
      favicon: null,
      email: site.contact.email,
      phones: [site.contact.phone],
      address: site.contact.address,
      whatsapp: "",
      ...site.social,
      tiktok: "",
      copyright: `${site.name}. Registration no. ${site.registration}.`,
      announcementEnabled: false,
      announcementText: "",
      announcementLink: { label: "", href: "" },
      announcementTone: "gold",
      brandRed: "",
      brandGold: "",
      brandGreen: "",
    }),
    arDefaults: () => ({
      name: ar.siteText.name,
      tagline: ar.siteText.tagline,
      description: ar.siteText.description,
      address: ar.siteText.address,
      copyright: `${ar.siteText.name}. رقم التسجيل ${site.registration}.`,
    }),
  },
  navigation: {
    key: "navigation",
    label: "Navigation & footer",
    description: "Header menu, secondary links, the header button and footer columns.",
    permission: "content.edit",
    critical: true,
    fields: [
      linkList("main", "Main menu", true, 8),
      linkList("secondary", "Secondary links (menu footer)", false, 6),
      { name: "headerCta", label: "Header button", type: "link" },
      {
        name: "footer",
        label: "Footer columns",
        type: "list",
        itemLabel: "Column",
        titleField: "title",
        max: 4,
        wide: true,
        fields: [
          { name: "title", label: "Column heading", type: "text", max: 40, required: true },
          linkList("items", "Links", false, 8),
        ],
      },
      { name: "footerBlurb", label: "Footer text", type: "textarea", max: 300, wide: true, hint: "Shown under the tagline in the footer." },
      { name: "showNewsletter", label: "Show newsletter sign-up in the footer", type: "boolean" },
    ],
    defaults: () => ({
      main: mainNav.map((n) => ({ label: n.label, href: n.href, description: n.description ?? "" })),
      secondary: secondaryNav.map((n) => ({ label: n.label, href: n.href })),
      headerCta: { label: "Donate", href: "/donate" },
      footer: footerNav.map((c) => ({ title: c.title, items: c.items.map((n) => ({ label: n.label, href: n.href })) })),
      footerBlurb: "",
      showNewsletter: true,
    }),
    arDefaults: () => ({
      main: ar.mainNav.map((n) => ({ label: n.label, description: n.description ?? "" })),
      secondary: ar.secondaryNav.map((n) => ({ label: n.label })),
      headerCta: "تبرّع",
      footer: ar.footerNav.map((c) => ({ title: c.title, items: c.items.map((n) => ({ label: n.label })) })),
    }),
  },
  about: {
    key: "about",
    label: "About page",
    description: "Introduction, vision, mission, values, approach and commitment.",
    permission: "content.edit",
    fields: [
      { name: "intro", label: "Introduction paragraphs", type: "lines", max: 6, hint: "One paragraph per line.", wide: true },
      { name: "image", label: "Photo", type: "image" },
      { name: "vision", label: "Vision", type: "textarea", max: 600, wide: true },
      { name: "mission", label: "Mission", type: "textarea", max: 600, wide: true },
      { name: "values", label: "Values", type: "lines", max: 10, hint: "One per line." },
      {
        name: "approach",
        label: "Our approach",
        type: "list",
        itemLabel: "Principle",
        titleField: "title",
        max: 8,
        wide: true,
        fields: [
          { name: "title", label: "Title", type: "text", max: 60, required: true },
          { name: "body", label: "Text", type: "textarea", max: 300 },
        ],
      },
      { name: "commitment", label: "Commitment", type: "textarea", max: 600, wide: true },
      {
        name: "leadership",
        label: "Leadership",
        type: "list",
        itemLabel: "Person",
        titleField: "name",
        max: 12,
        wide: true,
        fields: [
          { name: "name", label: "Name", type: "text", max: 80, required: true },
          { name: "role", label: "Role", type: "text", max: 80 },
          { name: "photo", label: "Photo", type: "image", hint: "Portrait, head and shoulders. Shown cropped to 4:5." },
        ],
      },
    ],
    defaults: () => ({
      intro: [...about.intro],
      image: about.image,
      vision: about.vision,
      mission: about.mission,
      values: [...about.values],
      approach: about.approach.map((a) => ({ ...a })),
      commitment: about.commitment,
      leadership: site.leadership.map((l) => ({ ...l })),
    }),
    arDefaults: () => ({
      intro: [...ar.about.intro],
      vision: ar.about.vision,
      mission: ar.about.mission,
      values: [...ar.about.values],
      approach: ar.about.approach.map((a) => ({ ...a })),
      commitment: ar.about.commitment,
      leadership: ar.siteText.leadership.map((l) => ({ ...l })),
    }),
  },
  privacy: {
    key: "privacy",
    label: "Privacy notice",
    description: "Sections of the privacy notice.",
    permission: "content.edit",
    fields: [
      { name: "updated", label: "Last updated", type: "text", max: 40, required: true },
      {
        name: "sections",
        label: "Sections",
        type: "list",
        itemLabel: "Section",
        titleField: "title",
        max: 20,
        wide: true,
        fields: [
          { name: "title", label: "Heading", type: "text", max: 80, required: true },
          { name: "body", label: "Text", type: "textarea", max: 3000, required: true },
        ],
      },
    ],
    defaults: () => ({ updated: privacy.updated, sections: privacy.sections.map((s) => ({ ...s })) }),
    arDefaults: () => ({ updated: ar.privacy.updated, sections: ar.privacy.sections.map((s) => ({ ...s })) }),
  },
  seo: {
    key: "seo",
    label: "SEO defaults",
    description: "Search engine indexing, default sharing image and verification.",
    permission: "seo.edit",
    critical: true,
    fields: [
      { name: "indexing", label: "Allow search engines to index the site", type: "boolean", hint: "Turn off only for a staging copy." },
      { name: "titleTemplate", label: "Title suffix", type: "text", max: 80, hint: "Added after each page title, e.g. “· Attayseer”." },
      { name: "ogImage", label: "Default sharing image", type: "image", hint: "1200×630. Leave empty for the generated image." },
      { name: "googleVerification", label: "Google Search Console verification code", type: "text", i18n: false, max: 120 },
      { name: "extraDisallow", label: "Extra paths to hide from crawlers", type: "lines", i18n: false, max: 20, hint: "One path per line, e.g. /draft-page" },
    ],
    defaults: () => ({ indexing: true, titleTemplate: "", ogImage: null, googleVerification: "", extraDisallow: [] }),
  },
  payments: {
    key: "payments",
    label: "Payment settings",
    description: "Which providers, currencies and methods donors can use.",
    permission: "payments.manage",
    critical: true,
    fields: [
      { name: "paystackEnabled", label: "Accept donations through Paystack", type: "boolean" },
      { name: "currencies", label: "Currencies offered to donors", type: "tags", options: ["KES", "USD"] },
      { name: "channels", label: "Payment methods on the checkout page", type: "tags", options: ["card", "mobile_money", "bank", "bank_transfer", "ussd", "apple_pay"] },
      { name: "monthlyEnabled", label: "Offer monthly giving", type: "boolean" },
      { name: "presetsKES", label: "Suggested amounts (KES)", type: "tags", hint: "Comma-separated, e.g. 1000, 2500, 5000" },
      { name: "presetsUSD", label: "Suggested amounts (USD)", type: "tags" },
    ],
    defaults: () => ({
      paystackEnabled: true,
      currencies: ["KES", "USD"],
      channels: [],
      monthlyEnabled: true,
      presetsKES: ["1000", "2500", "5000", "10000"],
      presetsUSD: ["10", "25", "50", "100"],
    }),
  },
  automations: {
    key: "automations",
    label: "Automated emails",
    description: "Turn each automatic email on or off.",
    permission: "comms.templates",
    fields: [
      { name: "donorWelcome", label: "New donor account: welcome email", type: "boolean" },
      { name: "donationThanks", label: "Successful donation: thank-you & receipt", type: "boolean" },
      { name: "donationFailed", label: "Failed monthly payment: notice to donor", type: "boolean" },
      { name: "monthlyReminder", label: "Monthly gift: reminder before each charge", type: "boolean" },
      { name: "campaignAnnouncement", label: "New campaign: email opted-in donors", type: "boolean" },
      { name: "givingNudge", label: "“Give again” reminders (opted-in donors, every 90+ days)", type: "boolean" },
      { name: "volunteerReceived", label: "Volunteer application: confirmation to applicant", type: "boolean" },
      { name: "volunteerApproved", label: "Volunteer approved: welcome email", type: "boolean" },
      { name: "eventRegistration", label: "Event registration: confirmation", type: "boolean" },
      { name: "teamGiftNotice", label: "Every gift: notice to the team", type: "boolean" },
      { name: "teamNotifyEmail", label: "Team notification address", type: "email" },
    ],
    defaults: () => ({
      donorWelcome: true,
      donationThanks: true,
      donationFailed: true,
      monthlyReminder: true,
      campaignAnnouncement: true,
      givingNudge: true,
      volunteerReceived: true,
      volunteerApproved: true,
      eventRegistration: true,
      teamGiftNotice: true,
      teamNotifyEmail: process.env.GIFT_NOTIFY_EMAIL ?? "",
    }),
  },
} satisfies Record<string, DocumentDef>;

export type DocumentKey = keyof typeof DOCUMENTS;
export const pageKey = (k: string) => `page:${k}`;
