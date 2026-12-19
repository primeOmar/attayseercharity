import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { fontVariables } from "../fonts";
import { site } from "@/content/site";
import { JsonLd, languageAlternates, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { getDocument, getSettings } from "@/lib/content/store";
import { hexColor } from "@/lib/utils";
import { dirOf, isLocale, locales, ogLocale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { LocaleProvider } from "@/i18n/client";
import type { CSSProperties } from "react";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

/** Site-wide metadata from Website settings and SEO defaults (admin-managed). */
export async function generateMetadata(): Promise<Metadata> {
  const [settings, seo, locale] = await Promise.all([getSettings(), getDocument("seo"), getLocale()]);
  const ogImage = seo.ogImage as { src: string; width: number; height: number } | null;
  return {
    metadataBase: new URL(site.url),
    title: {
      default: `${settings.name} — ${settings.tagline}`,
      template: seo.titleTemplate ? `%s ${seo.titleTemplate}` : `%s · ${settings.name}`,
    },
    description: settings.description,
    applicationName: settings.name,
    alternates: languageAlternates("/", locale),
    openGraph: {
      type: "website",
      siteName: settings.name,
      locale: ogLocale[locale],
      url: locale === "en" ? "/" : `/${locale}`,
      ...(ogImage ? { images: [{ url: ogImage.src, width: ogImage.width, height: ogImage.height }] } : {}),
    },
    twitter: { card: "summary_large_image" },
    formatDetection: { telephone: false },
    ...(settings.favicon ? { icons: { icon: settings.favicon.src, apple: settings.favicon.src } } : {}),
    ...(seo.indexing ? {} : { robots: { index: false, follow: false } }),
    ...(seo.googleVerification ? { verification: { google: seo.googleVerification } } : {}),
    // The Arabic pages are already a human translation: stop Chrome/Google
    // from machine-translating them back to English (which kept the RTL
    // layout but swapped every word). English pages stay translatable.
    ...(locale === "ar" ? { other: { google: "notranslate" } } : {}),
  };
}

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  colorScheme: "dark light",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const settings = await getSettings();
  // Brand colours chosen in Website settings override the theme tokens.
  const brand: Record<string, string> = {};
  const red = hexColor(settings.brandRed);
  const gold = hexColor(settings.brandGold);
  const green = hexColor(settings.brandGreen);
  if (red) brand["--color-red-600"] = red;
  if (gold) brand["--color-gold-500"] = gold;
  if (green) brand["--color-green-700"] = green;

  return (
    <html lang={lang} dir={dirOf(lang)} translate={lang === "ar" ? "no" : undefined} className={`${fontVariables} antialiased`} style={brand as CSSProperties} suppressHydrationWarning>
      {/* Reveal animations switch on only after hydration (see RevealObserver),
          so content is fully visible if JavaScript is slow or unsupported. */}
      <body id="top">
        <JsonLd data={[organizationJsonLd(), websiteJsonLd(lang)]} />
        <LocaleProvider locale={lang}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
