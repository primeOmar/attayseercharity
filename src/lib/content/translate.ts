/**
 * Translations of CMS content. Shared by client (admin forms) and server.
 *
 * A translation is a partial copy of a document holding only its translatable
 * fields (text, textarea, rich text, lines, link labels, and lists of these).
 * Lists are matched to the English item at the same position; structure,
 * links, images, numbers and dates always come from the English version.
 *
 * Where a translation is stored:
 *   documents   site_content row "<key>@<locale>"
 *   entries     entries.data.i18n.<locale> (plus `title` for the entry title)
 */
import type { Locale } from "@/i18n/config";
import { validateDoc, type Doc, type Field } from "./fields";

export const translationKey = (key: string, locale: Locale) => `${key}@${locale}`;
/** site_content key of an entry's translation (by id, so renaming the slug keeps it). */
export const entryTranslationKey = (collection: string, id: string, locale: Locale) => translationKey(`entry:${collection}:${id}`, locale);
/** site_content key of a campaign's translation (campaigns live in the projects table). */
export const campaignTranslationKey = (id: string, locale: Locale) => translationKey(`campaign:${id}`, locale);

/** Extra translatable fields every entry has besides its schema: title and SEO words. */
export const ENTRY_TITLE_FIELDS: Field[] = [
  { name: "title", label: "Title", type: "text", max: 200, wide: true },
  { name: "seoTitle", label: "Meta title", type: "text", max: 70 },
  { name: "seoDescription", label: "Meta description", type: "textarea", max: 170 },
];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const filled = (v: unknown) => (typeof v === "string" ? v.trim() !== "" : Array.isArray(v) ? v.length > 0 : v != null);

export function isTranslatable(f: Field): boolean {
  if (f.i18n === false) return false;
  switch (f.type) {
    case "text":
    case "textarea":
    case "richtext":
    case "lines":
    case "link":
      return true;
    case "list":
      return f.fields.some(isTranslatable);
    default:
      return false;
  }
}

/** The schema of a translation: translatable fields only, none required, links reduced to their label. */
export function translationFields(fields: Field[]): Field[] {
  return fields.filter(isTranslatable).map((f): Field => {
    if (f.type === "list") return { ...f, required: false, fields: translationFields(f.fields) };
    if (f.type === "link") return { name: f.name, label: `${f.label} — label`, type: "text", max: 80, wide: f.wide, hint: f.hint };
    return { ...f, required: false } as Field;
  });
}

/** Validate untrusted translation JSON against the translation schema. */
export function validateTranslation(fields: Field[], input: unknown) {
  return validateDoc(translationFields(fields), input);
}

/**
 * Overlay a translation on a document. Empty translated values fall back to
 * the base (English) value; list items are matched by position.
 */
export function applyTranslation(fields: Field[], base: Doc, tr: unknown): Doc {
  if (!isObj(tr)) return base;
  const out: Doc = { ...base };
  for (const f of fields) {
    if (!isTranslatable(f)) continue;
    const t = tr[f.name];
    if (f.type === "list") {
      const items = Array.isArray(base[f.name]) ? (base[f.name] as Doc[]) : [];
      const trItems = Array.isArray(t) ? t : [];
      out[f.name] = items.map((item, i) => applyTranslation(f.fields, item, trItems[i]));
    } else if (f.type === "link") {
      const label = isObj(t) ? t.label : t;
      if (filled(label) && isObj(base[f.name])) out[f.name] = { ...(base[f.name] as object), label };
    } else if (filled(t)) {
      out[f.name] = t;
    }
  }
  return out;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Apply the built-in translation (content/ar.ts) only where the English value
 * is still the built-in English text. Once an editor changes the English, the
 * old built-in translation no longer matches, so English shows until someone
 * translates the new text in the admin.
 */
export function applyBuiltInTranslation(fields: Field[], doc: Doc, enDefaults: Doc, trDefaults: Doc): Doc {
  const out: Doc = { ...doc };
  for (const f of fields) {
    if (!isTranslatable(f)) continue;
    const cur = doc[f.name];
    const def = enDefaults[f.name];
    const tr = trDefaults[f.name];
    if (tr === undefined) continue;
    if (same(cur, def)) {
      // Overlay rather than replace: lists and links keep their English
      // structure (hrefs, images), only the words change.
      out[f.name] = applyTranslation([f], { [f.name]: cur }, { [f.name]: tr })[f.name];
    } else if (f.type === "list" && Array.isArray(cur) && Array.isArray(def) && Array.isArray(tr)) {
      out[f.name] = (cur as Doc[]).map((item, i) =>
        isObj(def[i]) && isObj(tr[i]) ? applyBuiltInTranslation(f.fields, item, def[i] as Doc, tr[i] as Doc) : item,
      );
    }
  }
  return out;
}

/** The translatable part of a document — what the admin's translation form starts from. */
export function extractTranslation(fields: Field[], doc: Doc): Doc {
  const out: Doc = {};
  for (const f of fields) {
    if (!isTranslatable(f)) continue;
    const v = doc[f.name];
    if (f.type === "list") out[f.name] = Array.isArray(v) ? (v as Doc[]).map((item) => extractTranslation(f.fields, isObj(item) ? item : {})) : [];
    else if (f.type === "link") out[f.name] = isObj(v) ? String(v.label ?? "") : "";
    else out[f.name] = v ?? (f.type === "lines" ? [] : "");
  }
  return out;
}
