"use client";

import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { LOCALE_COOKIE, languageNames, localizeHref, splitLocale, type Locale } from "@/i18n/config";
import { useLocale, useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/**
 * English ⇄ العربية. Remembers the choice in a cookie (the proxy then stops
 * auto-redirecting by browser language) and does a full page load, because
 * the document's language and direction change.
 */
export function LanguageSwitch({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const locale = useLocale();
  const t = useT();
  const pathname = usePathname() ?? "/";
  const target: Locale = locale === "ar" ? "en" : "ar";
  const href = localizeHref(splitLocale(pathname).path, target);

  return (
    <a
      href={href}
      hrefLang={target}
      lang={target}
      aria-label={t.chrome.switchTo}
      title={t.chrome.switchTo}
      onClick={(e) => {
        document.cookie = `${LOCALE_COOKIE}=${target}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
        // Keep the query string and anchor (e.g. filters, #governance).
        e.preventDefault();
        window.location.assign(href + window.location.search + window.location.hash);
      }}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-pill px-2 text-sm font-medium transition-colors sm:px-3",
        tone === "light" ? "text-ivory-50 hover:text-gold-300" : "text-ink-950 hover:text-green-700",
        className,
      )}
    >
      <Languages aria-hidden="true" className="size-4 shrink-0" />
      <span className={cn(target === "ar" ? "font-sans text-[0.95rem]" : "text-[0.8rem] tracking-[0.08em] uppercase")}>{languageNames[target]}</span>
    </a>
  );
}
