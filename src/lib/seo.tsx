import type { Metadata } from "next";
import { site } from "@/content/site";
import { localizeHref, locales, ogLocale, type Locale } from "@/i18n/config";

export function absoluteUrl(path = "/") {
  return new URL(path, site.url).toString();
}

/**
 * Canonical URL in the page's language plus hreflang links to every language
 * version (x-default → English). `path` is the language-neutral site path.
 */
export function languageAlternates(path: string, locale: Locale): NonNullable<Metadata["alternates"]> {
  return {
    canonical: localizeHref(path, locale),
    languages: {
      ...Object.fromEntries(locales.map((l) => [l, localizeHref(path, l)])),
      "x-default": localizeHref(path, "en"),
    },
  };
}

interface PageMetaInput {
  title: string;
  description: string;
  /** Language-neutral site path, e.g. "/about". */
  path: string;
  locale: Locale;
  image?: { src: string; alt: string };
  /** Keep work-in-progress or private screens out of the index. */
  noIndex?: boolean;
  type?: "website" | "article";
}

/** Consistent per-page metadata: canonical + hreflang, Open Graph and Twitter cards. */
export function pageMetadata({ title, description, path, locale, image, noIndex, type = "website" }: PageMetaInput): Metadata {
  return {
    title,
    description,
    alternates: languageAlternates(path, locale),
    openGraph: {
      title,
      description,
      url: localizeHref(path, locale),
      type,
      siteName: site.name,
      locale: ogLocale[locale],
      alternateLocale: locales.filter((l) => l !== locale).map((l) => ogLocale[l]),
      ...(image && { images: [{ url: image.src, alt: image.alt }] }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(image && { images: [image.src] }),
    },
    ...(noIndex && { robots: { index: false, follow: true } }),
  };
}

/**
 * Organization / NGO structured data.
 * Only includes facts present in site config — empty fields are omitted so
 * we never publish claims that haven't been verified.
 */
export function organizationJsonLd() {
  const sameAs = Object.values(site.social).filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "NGO",
    "@id": `${absoluteUrl("/")}#organization`,
    name: site.name,
    url: absoluteUrl("/"),
    logo: absoluteUrl(site.logo.emblem.src),
    alternateName: site.nameArabic,
    description: site.description,
    areaServed: ["Kenya", "East Africa"],
    // Contact details are only published once confirmed (not placeholders).
    ...((site.isPlaceholder as boolean) ? {} : { email: site.contact.email }),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function websiteJsonLd(locale: Locale = "en") {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${absoluteUrl("/")}#website`,
    name: locale === "ar" ? site.nameArabic : site.name,
    url: absoluteUrl(localizeHref("/", locale)),
    publisher: { "@id": `${absoluteUrl("/")}#organization` },
    inLanguage: locale,
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Serialise JSON-LD safely (escapes `<` to prevent script injection). */
export function JsonLd({ data }: { data: object | object[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
