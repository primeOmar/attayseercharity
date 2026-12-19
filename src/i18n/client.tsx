"use client";

import { createContext, useContext, type ReactNode } from "react";
import { defaultLocale, localizeHref, type Locale } from "./config";
import { dictionaries, type Dictionary } from "./dictionaries";

const LocaleContext = createContext<Locale>(defaultLocale);

/**
 * Makes the page language available to Client Components. Only the locale
 * crosses the server/client boundary; each dictionary is a static module, so
 * Client Components read strings without them being serialised per page.
 */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useT(): Dictionary {
  return dictionaries[useContext(LocaleContext)];
}

/** Localise a site path for the current language. */
export function useLocalizeHref() {
  const locale = useContext(LocaleContext);
  return (href: string) => localizeHref(href, locale);
}
