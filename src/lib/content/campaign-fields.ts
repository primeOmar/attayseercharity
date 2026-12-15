/** Campaign editor schema (campaigns live in the `projects` table). Client-safe. */
import { causes } from "@/content/home";
import type { Field } from "./fields";

export const CAMPAIGN_STATUS_INFO = {
  draft: "Not on the website",
  upcoming: "Shown as coming soon; donations accepted",
  active: "Live and fundraising",
  paused: "Shown, marked paused; donations still possible",
  completed: "Shown as completed",
  archived: "Hidden from the website, kept for records",
} as const;

export const CAMPAIGN_FIELDS: Field[] = [
  { name: "summary", label: "Short description", type: "textarea", max: 400, required: true, wide: true, hint: "10–400 characters. Shown on cards and in search results." },
  { name: "body", label: "Full story", type: "richtext", max: 30_000, wide: true },
  { name: "image", label: "Main photo", type: "image", required: true },
  { name: "gallery", label: "Gallery", type: "gallery", max: 24 },
  {
    name: "cause_slug",
    label: "Programme",
    type: "select",
    options: causes.map((c) => ({ value: c.slug, label: c.title })),
  },
  { name: "category", label: "Category", type: "text", max: 60 },
  { name: "beneficiary", label: "Beneficiaries", type: "textarea", max: 400, hint: "Who this helps, e.g. “120 families in Garissa”." },
  { name: "goal", label: "Fundraising target", type: "number", min: 1 },
  { name: "currency", label: "Currency", type: "select", options: [{ value: "KES", label: "KES" }, { value: "USD", label: "USD" }] },
  {
    name: "raised",
    label: "Offline gifts recorded (cash, bank, in kind)",
    type: "number",
    min: 0,
    hint: "Online gifts are added automatically from verified payments — do not include them here.",
  },
  { name: "start_date", label: "Start date", type: "date" },
  { name: "end_date", label: "End date", type: "date" },
  { name: "when_label", label: "Timing as shown (optional)", type: "text", max: 60, hint: "e.g. “Ramadan 2027”" },
  { name: "cta_label", label: "Donate button text", type: "text", max: 40, hint: "Defaults to “Donate to this initiative”." },
];
