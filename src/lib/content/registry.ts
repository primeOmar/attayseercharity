/**
 * Every editable site_content key → its schema, defaults and permission.
 *   <document>     DOCUMENTS (settings, navigation, about, privacy, seo, payments, automations)
 *   page:<route>   header & SEO of a built-in page
 *   home           homepage sections (validated section by section)
 */
import type { Permission } from "@/lib/admin/permissions";
import { BUILT_IN_PAGES, DOCUMENTS, PAGE_FIELDS, pageDefaults, type BuiltInPageKey } from "./documents";
import type { Field } from "./fields";
import { defaultHome } from "./home-schema";

export interface ContentDef {
  key: string;
  label: string;
  description: string;
  /** Needed to edit drafts. Publishing additionally needs content.publish. */
  permission: Permission;
  fields: Field[];
  defaults: () => Record<string, unknown>;
  critical: boolean;
  /** Where to preview the change on the public site. */
  previewPath: string;
}

const DOC_PREVIEW: Record<string, string> = { about: "/about", privacy: "/privacy", automations: "", payments: "/donate" };

export function contentDef(key: string): ContentDef | null {
  if (key === "home") {
    return {
      key,
      label: "Homepage",
      description: "Sections, order and visibility of the homepage.",
      permission: "content.edit",
      fields: [],
      defaults: () => defaultHome() as unknown as Record<string, unknown>,
      critical: false,
      previewPath: "/",
    };
  }
  if (key.startsWith("page:")) {
    const page = BUILT_IN_PAGES.find((p) => `page:${p.key}` === key);
    if (!page) return null;
    return {
      key,
      label: `${page.label} page`,
      description: `Header, introduction and SEO for ${page.path}.`,
      permission: "content.edit",
      fields: PAGE_FIELDS,
      defaults: () => pageDefaults(page.key as BuiltInPageKey),
      critical: false,
      previewPath: page.path,
    };
  }
  if (key in DOCUMENTS) {
    const d = DOCUMENTS[key as keyof typeof DOCUMENTS] as unknown as {
      key: string;
      label: string;
      description: string;
      permission: Permission;
      fields: Field[];
      defaults: () => Record<string, unknown>;
      critical?: boolean;
    };
    return { ...d, critical: Boolean(d.critical), previewPath: DOC_PREVIEW[key] ?? "/" };
  }
  return null;
}
