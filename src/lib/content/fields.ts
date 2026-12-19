/**
 * Field schemas: one description drives the admin form, server validation and
 * the stored JSON shape. Shared by client and server — no server-only imports.
 */
import type { ImageAsset } from "@/types/content";

interface Base {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  /** Spans both columns in the two-column form grid. */
  wide?: boolean;
  /**
   * Set false for words that are the same in every language (phone numbers,
   * codes, colours). Text, rich text, lines, link labels and lists of them are
   * otherwise translatable (see translate.ts).
   */
  i18n?: false;
}

export type Field =
  | (Base & { type: "text" | "email" | "url"; max?: number; placeholder?: string })
  | (Base & { type: "textarea"; max?: number; rows?: number })
  | (Base & { type: "richtext"; max?: number })
  | (Base & { type: "number"; min?: number; max?: number; step?: number })
  | (Base & { type: "date" | "datetime" })
  | (Base & { type: "boolean" })
  | (Base & { type: "select"; options: readonly { value: string; label: string }[] })
  | (Base & { type: "tags"; options?: readonly string[]; max?: number })
  | (Base & { type: "lines"; max?: number; itemLabel?: string })
  | (Base & { type: "image" | "video" | "file" })
  | (Base & { type: "gallery"; max?: number })
  | (Base & { type: "link" })
  | (Base & { type: "list"; fields: Field[]; itemLabel: string; max?: number; titleField?: string });

export type FieldValue = unknown;
export type Doc = Record<string, FieldValue>;

export interface LinkValue {
  label: string;
  href: string;
}

export type MediaValue = ImageAsset & { mime?: string };

/** Hrefs editors may enter: site paths, anchors, http(s), mailto, tel, WhatsApp. */
export function safeHref(href: string) {
  const v = href.trim();
  if (!v) return "";
  if (/^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(v)) return v;
  return "";
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

function cleanMedia(v: unknown): MediaValue | null {
  if (!isObj(v) || typeof v.src !== "string" || !v.src) return null;
  const src = v.src.trim();
  if (!/^(\/(?!\/)|https:\/\/)/.test(src)) return null;
  return {
    src,
    alt: str(v.alt).slice(0, 300),
    width: Number(v.width) > 0 ? Math.round(Number(v.width)) : 1600,
    height: Number(v.height) > 0 ? Math.round(Number(v.height)) : 1000,
    ...(typeof v.blurDataURL === "string" && v.blurDataURL.startsWith("data:image/") ? { blurDataURL: v.blurDataURL } : {}),
    ...(typeof v.mime === "string" ? { mime: v.mime } : {}),
  };
}

export interface ValidationResult {
  value: Doc;
  errors: Record<string, string>;
}

/**
 * Coerce untrusted form JSON to the schema: unknown keys dropped, types fixed,
 * lengths capped, links checked. Rich text is sanitized by the caller on the
 * server (see sanitizeRichText) because the sanitizer is server-only.
 */
export function validateDoc(fields: Field[], input: unknown, path = ""): ValidationResult {
  const src = isObj(input) ? input : {};
  const value: Doc = {};
  const errors: Record<string, string> = {};

  for (const f of fields) {
    const raw = src[f.name];
    const key = path + f.name;
    const fail = (msg: string) => (errors[key] = msg);
    switch (f.type) {
      case "text":
      case "email":
      case "url":
      case "textarea":
      case "richtext": {
        let s = str(raw).trim();
        const max = f.max ?? (f.type === "richtext" ? 100_000 : f.type === "textarea" ? 4000 : 300);
        if (s.length > max) fail(`At most ${max.toLocaleString()} characters.`);
        s = s.slice(0, max);
        if (f.type === "email" && s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) fail("Enter a valid email address.");
        if (f.type === "url" && s && !safeHref(s)) fail("Use a link starting with /, https://, mailto: or tel:");
        if (f.required && !s) fail("Required.");
        value[f.name] = s;
        break;
      }
      case "number": {
        const s = str(raw).replace(/[,\s]/g, "");
        if (!s) {
          if (f.required) fail("Required.");
          value[f.name] = null;
          break;
        }
        const n = Number(s);
        if (!Number.isFinite(n)) fail("Enter a number.");
        else if (f.min !== undefined && n < f.min) fail(`At least ${f.min}.`);
        else if (f.max !== undefined && n > f.max) fail(`At most ${f.max}.`);
        value[f.name] = Number.isFinite(n) ? n : null;
        break;
      }
      case "date":
      case "datetime": {
        const s = str(raw).trim();
        if (s && Number.isNaN(Date.parse(s))) fail("Enter a valid date.");
        if (f.required && !s) fail("Required.");
        value[f.name] = s || null;
        break;
      }
      case "boolean":
        value[f.name] = raw === true || raw === "on" || raw === "true";
        break;
      case "select": {
        const s = str(raw);
        const ok = f.options.some((o) => o.value === s);
        if (!ok && (f.required || s)) fail("Choose an option.");
        value[f.name] = ok ? s : (f.options[0]?.value ?? "");
        break;
      }
      case "tags":
      case "lines": {
        const arr = (Array.isArray(raw) ? raw : str(raw).split(f.type === "tags" ? "," : "\n"))
          .map((x) => str(x).trim())
          .filter(Boolean)
          .slice(0, f.max ?? 50)
          .map((x) => x.slice(0, f.type === "tags" ? 60 : 2000));
        if (f.type === "tags" && f.options) {
          value[f.name] = arr.filter((x) => f.options!.includes(x));
        } else value[f.name] = arr;
        if (f.required && !arr.length) fail("Add at least one.");
        break;
      }
      case "image":
      case "video":
      case "file": {
        const m = cleanMedia(raw);
        if (f.required && !m) fail("Choose a file.");
        value[f.name] = m;
        break;
      }
      case "gallery": {
        const arr = (Array.isArray(raw) ? raw : []).map(cleanMedia).filter(Boolean).slice(0, f.max ?? 30);
        value[f.name] = arr;
        break;
      }
      case "link": {
        const o = isObj(raw) ? raw : {};
        const label = str(o.label).trim().slice(0, 80);
        const hrefRaw = str(o.href).trim().slice(0, 500);
        const href = safeHref(hrefRaw);
        if (hrefRaw && !href) fail("Use a link starting with /, https://, mailto: or tel:");
        if (f.required && (!label || !href)) fail("Add a label and a link.");
        value[f.name] = { label, href };
        break;
      }
      case "list": {
        const items = (Array.isArray(raw) ? raw : []).slice(0, f.max ?? 50);
        value[f.name] = items.map((item, i) => {
          const r = validateDoc(f.fields, item, `${key}.${i}.`);
          Object.assign(errors, r.errors);
          return r.value;
        });
        if (f.required && !items.length) fail(`Add at least one ${f.itemLabel.toLowerCase()}.`);
        break;
      }
    }
  }
  return { value, errors };
}

/** Walk a doc and transform every rich-text value (used for server-side sanitizing). */
export function mapRichText(fields: Field[], doc: Doc, fn: (html: string) => string): Doc {
  const out: Doc = { ...doc };
  for (const f of fields) {
    if (f.type === "richtext" && typeof out[f.name] === "string") out[f.name] = fn(out[f.name] as string);
    if (f.type === "list" && Array.isArray(out[f.name])) {
      out[f.name] = (out[f.name] as Doc[]).map((item) => mapRichText(f.fields, item, fn));
    }
  }
  return out;
}

/** Fill missing keys from defaults (shallow per field; lists replace wholesale). */
export function withDefaults<T extends Doc>(doc: Partial<T> | null | undefined, defaults: T): T {
  if (!doc) return defaults;
  const out = { ...defaults } as Doc;
  for (const [k, v] of Object.entries(doc)) if (v !== undefined && v !== null) out[k] = v;
  return out as T;
}

/** Empty value for a field (used when adding list items). */
export function emptyValue(f: Field): unknown {
  switch (f.type) {
    case "boolean":
      return false;
    case "number":
    case "date":
    case "datetime":
    case "image":
    case "video":
    case "file":
      return null;
    case "select":
      return f.options[0]?.value ?? "";
    case "tags":
    case "lines":
    case "gallery":
    case "list":
      return [];
    case "link":
      return { label: "", href: "" };
    default:
      return "";
  }
}
export const emptyDoc = (fields: Field[]): Doc => Object.fromEntries(fields.map((f) => [f.name, emptyValue(f)]));
