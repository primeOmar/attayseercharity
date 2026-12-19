/**
 * Homepage sections: types, editable fields and defaults (= the site's original
 * hand-written content, so the page is unchanged until an editor publishes).
 * Shared by the admin editor and the public homepage.
 */
import {
  donationProcess,
  finalCta,
  hero,
  impactStats,
  mission,
  transparency,
  volunteer,
} from "@/content/home";
import * as ar from "@/content/ar";
import type { ImageAsset } from "@/types/content";
import type { Field, LinkValue } from "./fields";


const imageField = (name = "image", label = "Image"): Field => ({ name, label, type: "image" });
const linesField = (name: string, label: string, hint = "One line per row. The last line is set in italics."): Field => ({
  name,
  label,
  type: "lines",
  max: 3,
  hint,
  required: true,
  wide: true,
});

export const SECTION_TYPES = {
  hero: {
    label: "Hero",
    description: "Full-screen opening photo with the main headline and calls to action.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
      { name: "lede", label: "Subheadline", type: "textarea", max: 400, required: true, wide: true },
      { name: "primaryCta", label: "Main button", type: "link" },
      { name: "secondaryCta", label: "Second button", type: "link" },
      {
        name: "slides",
        label: "Background photos",
        type: "list",
        itemLabel: "Photo",
        titleField: "label",
        max: 5,
        wide: true,
        fields: [
          { name: "label", label: "Label", type: "text", max: 40, required: true },
          { name: "caption", label: "Caption", type: "text", max: 160 },
          { name: "image", label: "Photo", type: "image", required: true },
        ],
      },
      { name: "video", label: "Background video (optional)", type: "video", hint: "MP4 or WebM, muted and looped. Replaces the photos when set." },
      { name: "overlay", label: "Overlay darkness (%)", type: "number", min: 0, max: 85, hint: "Extra darkening over the photo for legibility." },
    ],
  },
  mission: {
    label: "Mission",
    description: "Mission statement with the scroll-revealed text and photo collage.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("headline", "Headline"),
      { name: "statement", label: "Mission statement", type: "textarea", max: 800, required: true, wide: true },
      { name: "showPhotos", label: "Show the photo strip below", type: "boolean" },
    ],
  },
  impact: {
    label: "Impact statistics",
    description: "Animated counters for reported figures.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
      { name: "body", label: "Intro", type: "textarea", max: 500, wide: true },
      {
        name: "stats",
        label: "Statistics",
        type: "list",
        itemLabel: "Statistic",
        titleField: "label",
        max: 8,
        wide: true,
        fields: [
          { name: "label", label: "Label", type: "text", max: 80, required: true },
          { name: "value", label: "Number", type: "number", min: 0, required: true },
          { name: "prefix", label: "Before the number", type: "text", max: 6, i18n: false },
          { name: "suffix", label: "After the number", type: "text", max: 6, i18n: false },
        ],
      },
    ],
  },
  campaigns: {
    label: "Featured campaigns",
    description: "Campaigns marked “featured”, in a horizontal scroller.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
      { name: "ctaTitle", label: "Closing card headline", type: "text", max: 120 },
      { name: "ctaBody", label: "Closing card text", type: "textarea", max: 300 },
    ],
  },
  programmes: {
    label: "Programmes",
    description: "The foundation’s programmes as stacked cards.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
      { name: "body", label: "Intro", type: "textarea", max: 400, wide: true },
    ],
  },
  stories: {
    label: "News & stories",
    description: "The latest published stories, with a featured story.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
      { name: "count", label: "Stories to show", type: "number", min: 1, max: 6 },
      { name: "showPhotos", label: "Show the photo strip below", type: "boolean" },
    ],
  },
  process: {
    label: "How giving works",
    description: "Step-by-step journey of a gift.",
    single: true,
    fields: [
      {
        name: "steps",
        label: "Steps",
        type: "list",
        itemLabel: "Step",
        titleField: "title",
        max: 7,
        wide: true,
        fields: [
          { name: "title", label: "Title", type: "text", max: 60, required: true },
          { name: "description", label: "Description", type: "textarea", max: 400, required: true },
          { name: "image", label: "Photo", type: "image", required: true },
        ],
      },
    ],
  },
  testimonials: {
    label: "Testimonials",
    description: "Published testimonials marked “featured”.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
    ],
  },
  partners: {
    label: "Partners & sponsors",
    description: "Logos of published partners.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      { name: "title", label: "Headline", type: "text", max: 120 },
    ],
  },
  volunteer: {
    label: "Volunteer",
    description: "Invitation to volunteer or partner.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
      { name: "body", label: "Text", type: "textarea", max: 600, wide: true },
      { name: "roles", label: "Areas", type: "lines", max: 10, hint: "One per line." },
      imageField(),
      { name: "cta", label: "Button", type: "link" },
    ],
  },
  transparency: {
    label: "Transparency",
    description: "Commitments and reports.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      { name: "title", label: "Headline", type: "text", max: 120, required: true },
      { name: "body", label: "Text", type: "textarea", max: 600, wide: true },
      {
        name: "commitments",
        label: "Commitments",
        type: "list",
        itemLabel: "Commitment",
        titleField: "title",
        max: 8,
        wide: true,
        fields: [
          { name: "title", label: "Title", type: "text", max: 80, required: true },
          { name: "body", label: "Text", type: "textarea", max: 400, required: true },
        ],
      },
      {
        name: "reports",
        label: "Reports",
        type: "list",
        itemLabel: "Report",
        titleField: "title",
        max: 10,
        wide: true,
        fields: [
          { name: "title", label: "Title", type: "text", max: 80, required: true },
          { name: "period", label: "Period", type: "text", max: 40 },
          { name: "file", label: "PDF (leave empty for “Coming soon”)", type: "file" },
        ],
      },
    ],
  },
  newsletter: {
    label: "Newsletter",
    description: "Email sign-up band.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      { name: "title", label: "Headline", type: "text", max: 120, required: true },
      { name: "body", label: "Text", type: "textarea", max: 300 },
    ],
  },
  cta: {
    label: "Final donation call",
    description: "Closing band with the quick donation form.",
    single: true,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      linesField("title", "Headline"),
      { name: "body", label: "Text", type: "textarea", max: 300, wide: true },
      imageField(),
    ],
  },
  banner: {
    label: "Content block",
    description: "Free-form block: heading, rich text, photo and a button. Can be duplicated.",
    single: false,
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      { name: "title", label: "Headline", type: "text", max: 160, required: true, wide: true },
      { name: "body", label: "Text", type: "richtext", max: 20_000, wide: true },
      imageField(),
      { name: "cta", label: "Button", type: "link" },
      {
        name: "tone",
        label: "Background",
        type: "select",
        options: [
          { value: "light", label: "Light" },
          { value: "gold", label: "Warm gold" },
          { value: "dark", label: "Deep green" },
        ],
      },
    ],
  },
} as const satisfies Record<string, { label: string; description: string; single: boolean; fields: readonly Field[] }>;

export type SectionType = keyof typeof SECTION_TYPES;
export const isSectionType = (t: unknown): t is SectionType => typeof t === "string" && t in SECTION_TYPES;

export interface HomeSection {
  id: string;
  type: SectionType;
  visible: boolean;
  /** Label in the side rail and admin list (defaults to the type label). */
  label?: string;
  content: Record<string, unknown>;
}

export interface HomeDoc {
  sections: HomeSection[];
}

// ── Content shapes the components consume ──────────────────────────────────

export interface HeroContent {
  eyebrow: string;
  title: string[];
  lede: string;
  primaryCta: LinkValue;
  secondaryCta: LinkValue;
  slides: { label: string; caption: string; image: ImageAsset }[];
  video: (ImageAsset & { mime?: string }) | null;
  overlay: number | null;
}
export interface MissionContent { eyebrow: string; headline: string[]; statement: string; showPhotos: boolean }
export interface ImpactContent {
  eyebrow: string;
  title: string[];
  body: string;
  stats: { label: string; value: number; prefix?: string; suffix?: string }[];
}
export interface HeadingContent { eyebrow: string; title: string[]; body?: string }
export interface CampaignsContent extends HeadingContent { ctaTitle: string; ctaBody: string }
export interface StoriesContent extends HeadingContent { count: number; showPhotos: boolean }
export interface ProcessContent { steps: { title: string; description: string; image: ImageAsset }[] }
export interface VolunteerContent { eyebrow: string; title: string[]; body: string; roles: string[]; image: ImageAsset; cta: LinkValue }
export interface TransparencyContent {
  eyebrow: string;
  title: string;
  body: string;
  commitments: { title: string; body: string }[];
  reports: { title: string; period: string; file: (ImageAsset & { mime?: string }) | null }[];
}
export interface NewsletterContent { eyebrow: string; title: string; body: string }
export interface CtaContent { eyebrow: string; title: string[]; body: string; image: ImageAsset }
export interface BannerContent {
  eyebrow: string;
  title: string;
  body: string;
  image: ImageAsset | null;
  cta: LinkValue;
  tone: "light" | "gold" | "dark";
}

export const SECTION_DEFAULTS: { [K in SectionType]: Record<string, unknown> } = {
  hero: {
    eyebrow: hero.eyebrow,
    title: [...hero.title],
    lede: hero.lede,
    primaryCta: { label: "Donate now", href: "/donate" },
    secondaryCta: { label: "Explore our impact", href: "#impact" },
    slides: hero.slides.map((s) => ({ label: s.label, caption: s.caption, image: s.image })),
    video: null,
    overlay: 0,
  } satisfies HeroContent,
  mission: { eyebrow: mission.eyebrow, headline: [...mission.headline], statement: mission.statement, showPhotos: true } satisfies MissionContent,
  impact: {
    eyebrow: "Our impact",
    title: ["Commitment turned", "into community action."],
    body: "Figures from our reported activities in 2026 — in Naivasha, Nakuru County and beyond — delivered with partners including the Sule Initiative.",
    stats: impactStats.map((s) => ({ label: s.label, value: s.value, prefix: s.prefix ?? "", suffix: s.suffix ?? "" })),
  } satisfies ImpactContent,
  campaigns: {
    eyebrow: "Upcoming initiatives",
    title: ["What we’re", "planning next."],
    ctaTitle: "Every initiative starts with a conversation.",
    ctaBody: "Contact us about current needs and approved support arrangements.",
  } satisfies CampaignsContent,
  programmes: {
    eyebrow: "Our programmes",
    title: ["Five priorities.", "One community."],
    body: "Development priorities, one approach: community needs first, responsible use of resources, inclusive participation and sustainable outcomes.",
  } satisfies HeadingContent,
  stories: { eyebrow: "Activities & impact", title: ["Recent work", "in the field."], count: 3, showPhotos: true } satisfies StoriesContent,
  process: {
    steps: donationProcess.map((s) => ({ title: s.title, description: s.description, image: s.image })),
  } satisfies ProcessContent,
  testimonials: { eyebrow: "In their words", title: ["Voices from", "our community."] } satisfies HeadingContent,
  partners: { eyebrow: "Partners & sponsors", title: "Working together for lasting change." },
  volunteer: {
    eyebrow: volunteer.eyebrow,
    title: [...volunteer.title],
    body: volunteer.body,
    roles: [...volunteer.roles],
    image: volunteer.image,
    cta: { label: "Become a volunteer", href: "/volunteer" },
  } satisfies VolunteerContent,
  transparency: {
    eyebrow: transparency.eyebrow,
    title: transparency.title,
    body: transparency.body,
    commitments: transparency.commitments.map((c) => ({ ...c })),
    reports: transparency.reports.map((r) => ({ title: r.title, period: r.period, file: null })),
  } satisfies TransparencyContent,
  newsletter: { eyebrow: "Stay informed", title: "News from the field, a few times a year.", body: "No spam — only verified updates on our programmes." },
  cta: { eyebrow: finalCta.eyebrow, title: [...finalCta.title], body: finalCta.body, image: finalCta.image } satisfies CtaContent,
  banner: { eyebrow: "", title: "New section", body: "", image: null, cta: { label: "", href: "" }, tone: "light" } satisfies BannerContent,
};

/**
 * Built-in Arabic for each section's words (content/ar.ts). Applied on the
 * Arabic homepage wherever the English is still the built-in text.
 */
export const SECTION_AR_DEFAULTS: { [K in SectionType]?: Record<string, unknown> } = {
  hero: {
    eyebrow: ar.hero.eyebrow,
    title: [...ar.hero.title],
    lede: ar.hero.lede,
    primaryCta: "تبرّع الآن",
    secondaryCta: "اكتشف أثرنا",
    slides: ar.hero.slides.map((sl) => ({ label: sl.label, caption: sl.caption })),
  },
  mission: { eyebrow: ar.mission.eyebrow, headline: [...ar.mission.headline], statement: ar.mission.statement },
  impact: {
    eyebrow: "أثرنا",
    title: ["التزامٌ تحوّل", "إلى عمل مجتمعي."],
    body: "أرقام من أنشطتنا المُبلَّغ عنها في عام 2026 — في نيفاشا ومقاطعة ناكورو وخارجهما — نُفّذت مع شركاء من بينهم مبادرة سولي.",
    stats: ar.impactStats.map((st) => ({ label: st.label })),
  },
  campaigns: {
    eyebrow: "مبادرات قادمة",
    title: ["ما نخطّط له", "في المرحلة القادمة."],
    ctaTitle: "كل مبادرة تبدأ بحوار.",
    ctaBody: "تواصل معنا بشأن الاحتياجات الحالية وترتيبات الدعم المعتمدة.",
  },
  programmes: {
    eyebrow: "برامجنا",
    title: ["خمس أولويات.", "ومجتمع واحد."],
    body: "أولويات تنموية بنهج واحد: احتياجات المجتمع أولاً، والاستخدام المسؤول للموارد، والمشاركة الشاملة، والنتائج المستدامة.",
  },
  stories: { eyebrow: "الأنشطة والأثر", title: ["أعمالنا الأخيرة", "في الميدان."] },
  process: { steps: ar.donationProcess.map((st) => ({ title: st.title, description: st.description })) },
  testimonials: { eyebrow: "بكلماتهم", title: ["أصوات من", "مجتمعنا."] },
  partners: { eyebrow: "الشركاء والرعاة", title: "نعمل معاً من أجل تغيير دائم." },
  volunteer: {
    eyebrow: ar.volunteer.eyebrow,
    title: [...ar.volunteer.title],
    body: ar.volunteer.body,
    roles: [...ar.volunteer.roles],
    cta: "انضم متطوعاً",
  },
  transparency: {
    eyebrow: ar.transparency.eyebrow,
    title: ar.transparency.title,
    body: ar.transparency.body,
    commitments: ar.transparency.commitments.map((c) => ({ ...c })),
    reports: ar.transparency.reports.map((r) => ({ title: r.title, period: r.period })),
  },
  newsletter: { eyebrow: "ابقَ على اطلاع", title: "أخبار من الميدان، بضع مرات في السنة.", body: "بلا رسائل مزعجة — فقط تحديثات موثّقة عن برامجنا." },
  cta: { eyebrow: ar.finalCta.eyebrow, title: [...ar.finalCta.title], body: ar.finalCta.body },
};

/** Arabic names of the default sections (side rail). */
export const SECTION_AR_LABELS: Record<string, string> = {
  Welcome: "الترحيب",
  Mission: "الرسالة",
  Impact: "الأثر",
  Initiatives: "المبادرات",
  Programmes: "البرامج",
  Stories: "القصص",
  "How it works": "كيف نعمل",
  Testimonials: "الشهادات",
  Partners: "الشركاء",
  Volunteer: "التطوع",
  Transparency: "الشفافية",
  Newsletter: "النشرة البريدية",
  Give: "تبرّع",
};

/** The original homepage, in order. New section types start hidden. */
export function defaultHome(): HomeDoc {
  const order: [SectionType, string, boolean][] = [
    ["hero", "Welcome", true],
    ["mission", "Mission", true],
    ["impact", "Impact", true],
    ["campaigns", "Initiatives", true],
    ["programmes", "Programmes", true],
    ["stories", "Stories", true],
    ["process", "How it works", true],
    ["testimonials", "Testimonials", false],
    ["partners", "Partners", false],
    ["volunteer", "Volunteer", true],
    ["transparency", "Transparency", true],
    ["newsletter", "Newsletter", false],
    ["cta", "Give", true],
  ];
  return {
    sections: order.map(([type, label, visible]) => ({
      id: type,
      type,
      visible,
      label,
      content: structuredClone(SECTION_DEFAULTS[type]),
    })),
  };
}

/** Section content with defaults filled in for any field an older draft lacks. */
export function sectionContent<T>(section: HomeSection): T {
  return { ...SECTION_DEFAULTS[section.type], ...section.content } as T;
}
