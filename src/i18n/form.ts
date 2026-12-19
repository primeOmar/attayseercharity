import { defaultLocale, isLocale, type Locale } from "./config";
import { dictionaries } from "./dictionaries";

/**
 * Server Actions can't read the page language (next/root-params is not
 * available there), so public forms send it in a hidden "locale" field.
 */
export function formLocale(form: FormData): Locale {
  const v = form.get("locale");
  return isLocale(v) ? v : defaultLocale;
}

export function formDictionary(form: FormData) {
  return dictionaries[formLocale(form)];
}
