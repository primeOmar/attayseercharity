import { lang } from "next/root-params";
import { defaultLocale, isLocale, localizeHref, type Locale } from "./config";
import { dictionaries, type Dictionary } from "./dictionaries";

/**
 * The language of the page being rendered, from the [lang] root segment.
 * Outside the public site (admin, route handlers) this is English.
 * Usable in Server Components and inside "use cache" functions (the language
 * becomes part of the cache key); NOT in Server Actions — pass it from the form.
 */
export async function getLocale(): Promise<Locale> {
  try {
    const v = await lang();
    return isLocale(v) ? v : defaultLocale;
  } catch {
    return defaultLocale;
  }
}

export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()];
}

/** Localise a site path for the current page's language. */
export async function localPath(href: string) {
  return localizeHref(href, await getLocale());
}
