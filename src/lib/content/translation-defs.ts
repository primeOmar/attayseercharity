import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { defaultLocale, isLocale, localizeHref, type Locale } from "@/i18n/config";
import { CAMPAIGN_FIELDS } from "./campaign-fields";
import { COLLECTIONS, isCollectionKey } from "./collections";
import { DOCUMENTS, pageArDefaults, pageDefaults, type BuiltInPageKey } from "./documents";
import { withDefaults, type Doc, type Field } from "./fields";
import { SECTION_TYPES } from "./home-schema";
import { contentDef, type ContentDef } from "./registry";
import { getEntries, getHome, readContent } from "./store";
import { applyBuiltInTranslation, ENTRY_TITLE_FIELDS, extractTranslation, translationFields } from "./translate";
import { getCampaigns } from "@/lib/campaigns";

/**
 * Admin editing of translations. Every translation is a site_content row
 * "<base key>@<locale>" holding only the translatable fields; the admin edits
 * it with the normal draft/publish workflow, beside the English it translates.
 *
 *   <document>@ar                  settings, navigation, about, privacy, seo …
 *   page:<route>@ar                header & SEO words of a built-in page
 *   home@ar                        homepage sections, keyed by section id
 *   entry:<collection>:<id>@ar     a programme, project, story, event or page
 *   campaign:<id>@ar               an initiative (projects table)
 */
export interface TranslationDef extends ContentDef {
  locale: Locale;
  baseKey: string;
  /** The English the editor translates (shown beside every field). */
  reference: Doc;
  /** What the Arabic site shows today — the starting point when nothing is saved yet. */
  current: Doc;
  /** Where to edit the English. */
  englishHref: string;
}

export function splitTranslationKey(key: string): { baseKey: string; locale: Locale } | null {
  const at = key.lastIndexOf("@");
  if (at <= 0) return null;
  const locale = key.slice(at + 1);
  if (!isLocale(locale) || locale === defaultLocale) return null;
  return { baseKey: key.slice(0, at), locale };
}

const CAMPAIGN_TEXT = new Set(["summary", "body", "beneficiary", "when_label", "cta_label"]);
const TITLE_AND_SEO: Field[] = ENTRY_TITLE_FIELDS;

export async function translationDef(key: string): Promise<TranslationDef | null> {
  const def = await build(key);
  if (!def) return null;
  const current = blankUntranslated(def.current, def.reference) as Doc;
  return { ...def, current, defaults: () => current };
}

async function build(key: string): Promise<TranslationDef | null> {
  const parts = splitTranslationKey(key);
  if (!parts) return null;
  const { baseKey, locale } = parts;
  const arabic = (label: string) => `${label} — Arabic`;

  // ── Homepage: one single-item list per section, keyed by section id ─────
  if (baseKey === "home") {
    const [en, tr] = await Promise.all([getHome(defaultLocale), getHome(locale)]);
    const fields: Field[] = [];
    const reference: Doc = {};
    const current: Doc = {};
    for (const s of en.sections) {
      const typeFields = SECTION_TYPES[s.type].fields as unknown as Field[];
      const itemFields: Field[] = [
        { name: "label", label: "Section name", type: "text", max: 60, hint: "Shown in the page’s section menu." },
        ...translationFields(typeFields),
      ];
      fields.push({ name: s.id, label: s.label || SECTION_TYPES[s.type].label, type: "list", itemLabel: s.label || SECTION_TYPES[s.type].label, max: 1, wide: true, fields: itemFields });
      reference[s.id] = [{ label: s.label, ...s.content }];
      const t = tr.sections.find((x) => x.id === s.id);
      current[s.id] = [{ label: t?.label ?? "", ...extractTranslation(typeFields, (t?.content ?? {}) as Doc) }];
    }
    return {
      key,
      label: arabic("Homepage"),
      description: "Arabic wording of each homepage section. Order, photos and links follow the English homepage.",
      permission: "content.edit",
      fields,
      defaults: () => current,
      critical: false,
      previewPath: localizeHref("/", locale),
      locale,
      baseKey,
      reference,
      current,
      englishHref: "/admin/website/homepage",
    };
  }

  // ── CMS entries ──────────────────────────────────────────────────────────
  if (baseKey.startsWith("entry:")) {
    const [, collection, id] = baseKey.split(":");
    // Email templates are admin tools, not website content: nothing to translate.
    if (!isCollectionKey(collection) || collection === "email_templates" || !id || !supabaseConfigured()) return null;
    const def = COLLECTIONS[collection];
    const { data: row } = await createSupabaseAdmin().from("entries").select("id, slug, title, data, seo").eq("id", id).eq("collection", collection).maybeSingle();
    if (!row) return null;
    const dataFields = def.fields as Field[];
    const seo = (row.seo ?? {}) as Record<string, unknown>;
    const reference: Doc = { title: row.title, seoTitle: seo.title ?? "", seoDescription: seo.description ?? "", ...((row.data ?? {}) as Doc) };
    const shown = (await getEntries(collection, locale))?.find((e) => e.id === id);
    const current: Doc = shown
      ? { title: shown.title, seoTitle: shown.seo?.title ?? "", seoDescription: shown.seo?.description ?? "", ...extractTranslation(dataFields, shown.data as Doc) }
      : {};
    const fields = translationFields([...TITLE_AND_SEO, ...dataFields]);
    return {
      key,
      label: arabic(`${def.singular}: ${row.title}`),
      description: `Arabic wording of this ${def.singular.toLowerCase()}. Photos, dates, numbers and links follow the English.`,
      permission: def.permission,
      fields,
      defaults: () => current,
      critical: false,
      previewPath: "publicPath" in def && def.publicPath ? localizeHref(def.publicPath(row.slug as string), locale) : "",
      locale,
      baseKey,
      reference,
      current,
      englishHref: `/admin/${collection}/edit?id=${encodeURIComponent(id)}`,
    };
  }

  // ── Campaigns (projects table) ───────────────────────────────────────────
  if (baseKey.startsWith("campaign:")) {
    const id = baseKey.slice("campaign:".length);
    if (!id || !supabaseConfigured()) return null;
    const { data: row } = await createSupabaseAdmin()
      .from("projects")
      .select("id, slug, title, summary, body, beneficiary, when_label, cta_label, seo")
      .eq("id", id)
      .maybeSingle();
    if (!row) return null;
    const textFields = CAMPAIGN_FIELDS.filter((f) => CAMPAIGN_TEXT.has(f.name));
    const seo = (row.seo ?? {}) as Record<string, unknown>;
    const reference: Doc = {
      title: row.title,
      seoTitle: seo.title ?? "",
      seoDescription: seo.description ?? "",
      summary: row.summary ?? "",
      body: row.body ?? "",
      beneficiary: row.beneficiary ?? "",
      when_label: row.when_label ?? "",
      cta_label: row.cta_label ?? "",
    };
    const shown = (await getCampaigns(locale)).find((c) => c.id === id);
    const current: Doc = shown
      ? {
          title: shown.title,
          seoTitle: (shown.seo as Record<string, unknown> | undefined)?.title ?? "",
          seoDescription: (shown.seo as Record<string, unknown> | undefined)?.description ?? "",
          summary: shown.summary,
          body: shown.body ?? "",
          beneficiary: shown.beneficiary ?? "",
          when_label: shown.when ?? "",
          cta_label: shown.ctaLabel ?? "",
        }
      : {};
    return {
      key,
      label: arabic(`Initiative: ${row.title}`),
      description: "Arabic wording of this initiative. Photos, amounts and dates follow the English.",
      permission: "campaigns.manage",
      fields: translationFields([...TITLE_AND_SEO, ...textFields]),
      defaults: () => current,
      critical: false,
      previewPath: localizeHref(`/campaigns/${row.slug}`, locale),
      locale,
      baseKey,
      reference,
      current,
      englishHref: `/admin/campaigns/edit?id=${encodeURIComponent(id)}`,
    };
  }

  // ── Documents and built-in page headers ──────────────────────────────────
  const base = contentDef(baseKey);
  if (!base || base.key === "home") return null;
  const fields = translationFields(base.fields);
  if (!fields.length) return null;
  const enDefaults = base.defaults();
  const reference = withDefaults((await readContent(baseKey)) as Doc | null, enDefaults);
  const arDefaults = baseKey.startsWith("page:")
    ? pageArDefaults(baseKey.slice(5) as BuiltInPageKey)
    : (DOCUMENTS[baseKey as keyof typeof DOCUMENTS] as { arDefaults?: () => Doc }).arDefaults?.();
  const builtInArabic = arDefaults ? applyBuiltInTranslation(base.fields, reference, enDefaults, arDefaults) : reference;
  // Start from the built-in Arabic; fields with no Arabic yet start empty.
  const current = blankUntranslated(extractTranslation(base.fields, builtInArabic), extractTranslation(base.fields, reference)) as Doc;
  return {
    ...base,
    key,
    label: arabic(base.label),
    description: `Arabic wording. ${base.description}`,
    fields,
    defaults: () => current,
    previewPath: base.previewPath ? localizeHref(base.previewPath, locale) : "",
    locale,
    baseKey,
    reference: baseKey.startsWith("page:") ? withDefaults(reference, pageDefaults(baseKey.slice(5) as BuiltInPageKey)) : reference,
    current,
    englishHref: baseKey.startsWith("page:") || baseKey === "about" || baseKey === "privacy" ? `/admin/website/document?key=${encodeURIComponent(baseKey)}` : `/admin/website/${baseKey}`,
  };
}

/** Values identical to the English are not translations: show them empty. */
function blankUntranslated(tr: unknown, en: unknown): unknown {
  if (typeof tr === "string") return tr === en ? "" : tr;
  if (Array.isArray(tr)) {
    if (tr.every((x) => typeof x === "string")) return JSON.stringify(tr) === JSON.stringify(en) ? [] : tr;
    return tr.map((x, i) => blankUntranslated(x, Array.isArray(en) ? en[i] : undefined));
  }
  if (tr && typeof tr === "object") {
    const e = (en && typeof en === "object" ? en : {}) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(tr).map(([k, v]) => [k, blankUntranslated(v, e[k])]));
  }
  return tr;
}
