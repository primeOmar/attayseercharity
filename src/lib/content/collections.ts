/**
 * Content collections stored in the `entries` table. One definition drives the
 * admin list, the editor, validation and the public pages.
 */
import { builtIn, type BuiltInContent } from "@/content/localized";
import type { Permission } from "@/lib/admin/permissions";
import type { Field } from "./fields";

export interface CollectionDef {
  key: string;
  label: string;
  singular: string;
  description: string;
  permission: Permission;
  fields: Field[];
  /** Columns from `data` shown in the admin table (besides title/status/updated). */
  columns: { field: string; label: string }[];
  /** Public URL for an entry, if it has its own page. */
  publicPath?: (slug: string) => string;
  /** Public listing page. */
  listPath?: string;
  /** Has per-entry SEO fields. */
  seo: boolean;
  /** Ordered by hand (drag/arrow reordering) instead of date. */
  manualOrder?: boolean;
  /** Label for the "featured" flag, if used. */
  featuredLabel?: string;
  /**
   * Existing hand-written content that can be imported on first use. Called
   * with the Arabic built-in content to get the matching Arabic words.
   */
  seed?: (content?: BuiltInContent) => { slug: string; title: string; data: Record<string, unknown>; featured?: boolean }[];
}

const isoDate = (label?: string) => (label ? new Date(`${label} UTC`).toISOString().slice(0, 10) : null);

const tones = [
  { value: "gold", label: "Gold" },
  { value: "green", label: "Green" },
  { value: "red", label: "Red" },
] as const;

export const COLLECTIONS = {
  programs: {
    key: "programs",
    label: "Programmes",
    singular: "Programme",
    description: "The foundation’s development priorities, shown on /causes and the homepage.",
    permission: "programs.manage",
    publicPath: (s) => `/causes/${s}`,
    listPath: "/causes",
    seo: true,
    manualOrder: true,
    featuredLabel: "Show on the homepage",
    columns: [{ field: "summary", label: "Summary" }],
    fields: [
      { name: "summary", label: "One-line summary", type: "textarea", max: 300, required: true, wide: true },
      { name: "description", label: "Description", type: "richtext", max: 20_000, required: true, wide: true },
      { name: "image", label: "Photo", type: "image", required: true },
      { name: "tone", label: "Accent colour", type: "select", options: tones },
      { name: "objectives", label: "Objectives", type: "lines", max: 12, hint: "One per line." },
      { name: "beneficiaries", label: "Target beneficiaries", type: "textarea", max: 600 },
      { name: "locations", label: "Locations", type: "tags", max: 20, hint: "Comma-separated." },
      { name: "outcomes", label: "Outcomes", type: "lines", max: 12, hint: "One per line." },
      {
        name: "highlights",
        label: "Highlights",
        type: "list",
        itemLabel: "Highlight",
        titleField: "text",
        max: 12,
        wide: true,
        fields: [
          { name: "kind", label: "Type", type: "select", options: [{ value: "reported", label: "Reported" }, { value: "upcoming", label: "Upcoming" }] },
          { name: "text", label: "Text", type: "textarea", max: 400, required: true },
        ],
      },
    ],
    seed: ({ causes } = builtIn("en")) =>
      causes.map((c) => ({
        slug: c.slug,
        title: c.title,
        featured: c.active,
        data: {
          summary: c.summary,
          description: `<p>${c.description}</p>`,
          image: c.image,
          tone: c.tone,
          objectives: [],
          beneficiaries: "",
          locations: [],
          outcomes: [],
          highlights: c.highlights ?? [],
        },
      })),
  },
  projects: {
    key: "projects",
    label: "Projects & impact",
    singular: "Project",
    description: "Delivered and ongoing projects — the impact portfolio on /impact.",
    permission: "programs.manage",
    publicPath: (s) => `/impact/${s}`,
    listPath: "/impact",
    seo: true,
    featuredLabel: "Feature in the impact portfolio",
    columns: [
      { field: "projectStatus", label: "Stage" },
      { field: "location", label: "Location" },
    ],
    fields: [
      { name: "summary", label: "Summary", type: "textarea", max: 400, required: true, wide: true },
      { name: "body", label: "Full description", type: "richtext", max: 30_000, wide: true },
      { name: "image", label: "Main photo", type: "image", required: true },
      { name: "gallery", label: "Gallery", type: "gallery", max: 24, wide: true },
      { name: "category", label: "Focus / category", type: "text", max: 60 },
      { name: "location", label: "Location", type: "text", max: 120 },
      {
        name: "projectStatus",
        label: "Stage",
        type: "select",
        options: [
          { value: "planned", label: "Planned" },
          { value: "ongoing", label: "Ongoing" },
          { value: "completed", label: "Completed" },
        ],
      },
      { name: "dateLabel", label: "Date (as shown)", type: "text", max: 40, hint: "e.g. “9 March 2026”" },
      { name: "startDate", label: "Start date", type: "date" },
      { name: "endDate", label: "Completion date", type: "date" },
      { name: "provided", label: "What was provided", type: "textarea", max: 400 },
      { name: "reached", label: "Who it reached", type: "textarea", max: 400 },
      { name: "beneficiaries", label: "Beneficiaries reached (number)", type: "number", min: 0 },
      { name: "partner", label: "Partner", type: "text", max: 120 },
      { name: "currency", label: "Currency", type: "select", options: [{ value: "KES", label: "KES" }, { value: "USD", label: "USD" }] },
      { name: "budget", label: "Budget", type: "number", min: 0 },
      { name: "funding", label: "Funding received", type: "number", min: 0 },
      {
        name: "stats",
        label: "Impact statistics",
        type: "list",
        itemLabel: "Statistic",
        titleField: "label",
        max: 8,
        wide: true,
        fields: [
          { name: "label", label: "Label", type: "text", max: 80, required: true },
          { name: "value", label: "Value", type: "text", max: 20, required: true, i18n: false },
        ],
      },
      {
        name: "reports",
        label: "Project reports",
        type: "list",
        itemLabel: "Report",
        titleField: "title",
        max: 10,
        wide: true,
        fields: [
          { name: "title", label: "Title", type: "text", max: 120, required: true },
          { name: "file", label: "File", type: "file", required: true },
        ],
      },
      { name: "campaigns", label: "Related campaigns", type: "tags", max: 10, hint: "Campaign web addresses (slugs), comma-separated." },
    ],
    seed: ({ activities } = builtIn("en")) =>
      activities.map((a) => ({
        slug: a.slug,
        title: a.title,
        featured: true,
        data: {
          summary: a.body.slice(0, 400),
          body: `<p>${a.body}</p>`,
          image: a.image,
          gallery: [],
          category: a.focus,
          location: a.location,
          projectStatus: "completed",
          dateLabel: a.date,
          provided: a.provided,
          reached: a.reached,
          partner: a.partner ?? "",
          currency: "KES",
          stats: [],
          reports: [],
          campaigns: [],
        },
      })),
  },
  events: {
    key: "events",
    label: "Events",
    singular: "Event",
    description: "Fundraisers, outreach, volunteer days and conferences, with optional registration.",
    permission: "events.manage",
    publicPath: (s) => `/events/${s}`,
    listPath: "/events",
    seo: true,
    featuredLabel: "Feature on the events page",
    columns: [
      { field: "startsAt", label: "Starts" },
      { field: "location", label: "Location" },
    ],
    fields: [
      {
        name: "eventType",
        label: "Type",
        type: "select",
        options: [
          { value: "fundraising", label: "Fundraising event" },
          { value: "charity", label: "Charity event" },
          { value: "outreach", label: "Community outreach" },
          { value: "volunteer", label: "Volunteer event" },
          { value: "awareness", label: "Awareness campaign" },
          { value: "conference", label: "Conference" },
        ],
      },
      { name: "summary", label: "Summary", type: "textarea", max: 400, required: true, wide: true },
      { name: "body", label: "Details", type: "richtext", max: 30_000, wide: true },
      { name: "image", label: "Featured image", type: "image" },
      { name: "startsAt", label: "Starts", type: "datetime", required: true },
      { name: "endsAt", label: "Ends", type: "datetime" },
      { name: "location", label: "Location", type: "text", max: 160, required: true },
      { name: "registrationEnabled", label: "Accept registrations on the website", type: "boolean" },
      { name: "capacity", label: "Registration limit (people)", type: "number", min: 1, hint: "Leave empty for no limit." },
      { name: "registrationInfo", label: "Registration information", type: "textarea", max: 600, wide: true },
      {
        name: "eventStatus",
        label: "Event status",
        type: "select",
        options: [
          { value: "scheduled", label: "Scheduled" },
          { value: "postponed", label: "Postponed" },
          { value: "cancelled", label: "Cancelled" },
          { value: "completed", label: "Completed" },
        ],
      },
    ],
  },
  news: {
    key: "news",
    label: "News & stories",
    singular: "Article",
    description: "News, success stories, beneficiary stories and project updates.",
    permission: "content.edit",
    publicPath: (s) => `/news/${s}`,
    listPath: "/news",
    seo: true,
    featuredLabel: "Pin to the top",
    columns: [
      { field: "kind", label: "Type" },
      { field: "date", label: "Date" },
    ],
    fields: [
      {
        name: "kind",
        label: "Type",
        type: "select",
        options: [
          { value: "news", label: "News" },
          { value: "success", label: "Success story" },
          { value: "beneficiary", label: "Beneficiary story" },
          { value: "update", label: "Project update" },
        ],
      },
      { name: "excerpt", label: "Excerpt", type: "textarea", max: 500, required: true, wide: true },
      { name: "body", label: "Article", type: "richtext", max: 60_000, wide: true },
      { name: "image", label: "Featured image", type: "image", required: true },
      { name: "category", label: "Category", type: "text", max: 60, required: true },
      { name: "tags", label: "Tags", type: "tags", max: 12, hint: "Comma-separated." },
      { name: "author", label: "Author", type: "text", max: 80 },
      { name: "date", label: "Date of the activity", type: "date" },
      { name: "readingMinutes", label: "Reading time (minutes)", type: "number", min: 1, max: 60 },
    ],
    seed: ({ stories } = builtIn("en")) =>
      stories.map((s, i) => ({
        slug: s.slug,
        title: s.title,
        data: {
          kind: "success",
          excerpt: s.excerpt,
          body: `<p>${s.excerpt}</p>`,
          image: s.image,
          category: s.category,
          tags: [],
          author: "",
          // Dates are parsed from the English text (the Arabic month names aren't parseable).
          date: isoDate(builtIn("en").stories[i]?.date),
          readingMinutes: s.readingMinutes,
        },
      })),
  },
  testimonials: {
    key: "testimonials",
    label: "Testimonials",
    singular: "Testimonial",
    description: "Quotes from beneficiaries, partners and donors. Drafts are awaiting approval.",
    permission: "content.edit",
    seo: false,
    manualOrder: true,
    featuredLabel: "Show on the homepage",
    columns: [{ field: "role", label: "Description" }],
    fields: [
      { name: "quote", label: "Quote", type: "textarea", max: 800, required: true, wide: true },
      { name: "role", label: "Who they are", type: "text", max: 120, hint: "e.g. “Parent, Naivasha”" },
      { name: "photo", label: "Photo", type: "image", hint: "Only with the person’s written consent." },
      { name: "consent", label: "Written consent to publish is on file", type: "boolean", required: true },
    ],
  },
  partners: {
    key: "partners",
    label: "Partners & sponsors",
    singular: "Partner",
    description: "Partner organisations and sponsors, in the order shown.",
    permission: "content.edit",
    seo: false,
    manualOrder: true,
    featuredLabel: "Show on the homepage",
    columns: [{ field: "website", label: "Website" }],
    fields: [
      { name: "logo", label: "Logo", type: "image" },
      { name: "website", label: "Website", type: "url" },
      { name: "description", label: "About the partner", type: "textarea", max: 500, wide: true },
      {
        name: "kind",
        label: "Relationship",
        type: "select",
        options: [
          { value: "partner", label: "Partner" },
          { value: "sponsor", label: "Sponsor" },
          { value: "funder", label: "Funder" },
        ],
      },
    ],
  },
  pages: {
    key: "pages",
    label: "Custom pages",
    singular: "Page",
    description: "New pages at /your-page-address, built with the rich-text editor.",
    permission: "content.edit",
    publicPath: (s) => `/${s}`,
    seo: true,
    columns: [],
    fields: [
      { name: "eyebrow", label: "Small heading", type: "text", max: 60 },
      { name: "intro", label: "Introduction", type: "textarea", max: 400, wide: true },
      { name: "image", label: "Featured image", type: "image" },
      { name: "body", label: "Page content", type: "richtext", max: 100_000, wide: true },
      {
        name: "ctas",
        label: "Buttons",
        type: "list",
        itemLabel: "Button",
        titleField: "label",
        max: 3,
        wide: true,
        fields: [
          { name: "label", label: "Label", type: "text", max: 40, required: true },
          { name: "href", label: "Link", type: "url", required: true },
        ],
      },
    ],
  },
  email_templates: {
    key: "email_templates",
    label: "Email templates",
    singular: "Template",
    description: "Reusable emails for campaign updates, appreciation and volunteer news. {{name}} is replaced with the recipient’s first name.",
    permission: "comms.templates",
    seo: false,
    columns: [{ field: "subject", label: "Subject" }],
    fields: [
      { name: "subject", label: "Subject", type: "text", max: 150, required: true, wide: true },
      { name: "preheader", label: "Preview text", type: "text", max: 150, wide: true },
      { name: "heading", label: "Heading", type: "text", max: 150, required: true, wide: true },
      { name: "body", label: "Message", type: "richtext", max: 30_000, required: true, wide: true },
      { name: "cta", label: "Button", type: "link" },
      {
        name: "category",
        label: "Kind",
        type: "select",
        options: [
          { value: "marketing", label: "Update / appeal (needs opt-in)" },
          { value: "transactional", label: "Service message (about a gift or application)" },
        ],
      },
    ],
  },
} satisfies Record<string, CollectionDef>;

export type CollectionKey = keyof typeof COLLECTIONS;
export const COLLECTION_KEYS = Object.keys(COLLECTIONS) as CollectionKey[];
export const isCollectionKey = (k: unknown): k is CollectionKey => typeof k === "string" && k in COLLECTIONS;

export const SEO_FIELDS: Field[] = [
  { name: "title", label: "Meta title", type: "text", max: 70 },
  { name: "description", label: "Meta description", type: "textarea", max: 170 },
  { name: "ogImage", label: "Social sharing image", type: "image" },
  { name: "noindex", label: "Hide from search engines", type: "boolean" },
  { name: "canonical", label: "Canonical URL", type: "url" },
];

/** Slugs that custom pages may not take (existing routes). */
export const RESERVED_SLUGS = new Set([
  "about", "account", "admin", "api", "auth", "campaigns", "causes", "contact", "donate", "events", "impact",
  "login", "news", "privacy", "terms", "transparency", "unsubscribe", "volunteer", "sitemap.xml", "robots.txt",
  "icon.png", "apple-icon.png", "opengraph-image", "_next",
]);
