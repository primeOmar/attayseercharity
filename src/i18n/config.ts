/**
 * Languages the public website is published in. Shared by server, client and
 * the proxy — no server-only imports here.
 *
 * URLs: English is unprefixed (/about), Arabic lives under /ar (/ar/about).
 * Internally every public page is rendered under app/[lang]/…; the proxy
 * rewrites unprefixed URLs to /en/… (see src/proxy.ts).
 */
export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

/** Cookie holding the visitor's chosen language (set by the language switch). */
export const LOCALE_COOKIE = "lang";

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (locales as readonly string[]).includes(v);

export const dirOf = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");

/** Name of each language in its own script, for the language switch. */
export const languageNames: Record<Locale, string> = { en: "English", ar: "العربية" };

/** BCP 47 tag for Intl formatting. Arabic keeps Western digits (common across East Africa and the Gulf). */
export const intlLocale: Record<Locale, string> = { en: "en-GB", ar: "ar-u-nu-latn" };

/** Open Graph locale tags. */
export const ogLocale: Record<Locale, string> = { en: "en_KE", ar: "ar_AR" };

/**
 * Split a public pathname into its language and the language-neutral path.
 * "/ar/about" → { locale: "ar", path: "/about" }; "/about" → { locale: "en", path: "/about" }.
 */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const m = /^\/(en|ar)(?=\/|$)/.exec(pathname);
  if (!m) return { locale: defaultLocale, path: pathname || "/" };
  return { locale: m[1] as Locale, path: pathname.slice(m[0].length) || "/" };
}

/** Paths that are never localised (admin, API, auth callbacks, files). */
export function isUnlocalisedPath(path: string) {
  return /^\/(admin|api|auth|_next)(\/|$)/.test(path) || /^\/(sitemap\.xml|robots\.txt|favicon\.ico)$/.test(path);
}

/**
 * Public URL of a site path in a language. Leaves external links, anchors,
 * mailto/tel, admin/API paths and already-prefixed paths alone.
 */
export function localizeHref(href: string, locale: Locale): string {
  if (!href.startsWith("/") || href.startsWith("//")) return href;
  const [pathAndQuery, hash = ""] = href.split("#", 2);
  const qi = pathAndQuery.indexOf("?");
  const path = qi === -1 ? pathAndQuery : pathAndQuery.slice(0, qi);
  const query = qi === -1 ? "" : pathAndQuery.slice(qi);
  if (isUnlocalisedPath(path)) return href;
  const neutral = splitLocale(path).path;
  const out = locale === defaultLocale ? neutral : neutral === "/" ? `/${locale}` : `/${locale}${neutral}`;
  return out + query + (hash ? `#${hash}` : "");
}
