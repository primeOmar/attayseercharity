import type { Metadata, Viewport } from "next";
import { Inter_Tight, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { site } from "@/content/site";
import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { getDocument, getSettings } from "@/lib/content/store";
import { hexColor } from "@/lib/utils";
import type { CSSProperties } from "react";

/** UI sans — a tighter, more geometric companion to the editorial serif. */
const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

/** Site-wide metadata from Website settings and SEO defaults (admin-managed). */
export async function generateMetadata(): Promise<Metadata> {
  const [settings, seo] = await Promise.all([getSettings(), getDocument("seo")]);
  const ogImage = seo.ogImage as { src: string; width: number; height: number } | null;
  return {
    metadataBase: new URL(site.url),
    title: {
      default: `${settings.name} — ${settings.tagline}`,
      template: seo.titleTemplate ? `%s ${seo.titleTemplate}` : `%s · ${settings.name}`,
    },
    description: settings.description,
    applicationName: settings.name,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: settings.name,
      locale: site.locale,
      url: "/",
      ...(ogImage ? { images: [{ url: ogImage.src, width: ogImage.width, height: ogImage.height }] } : {}),
    },
    twitter: { card: "summary_large_image" },
    formatDetection: { telephone: false },
    ...(settings.favicon ? { icons: { icon: settings.favicon.src, apple: settings.favicon.src } } : {}),
    ...(seo.indexing ? {} : { robots: { index: false, follow: false } }),
    ...(seo.googleVerification ? { verification: { google: seo.googleVerification } } : {}),
  };
}

export const viewport: Viewport = {
  themeColor: "#0b0a08",
  colorScheme: "dark light",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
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
    <html
      lang="en"
      className={`${interTight.variable} ${instrumentSerif.variable} antialiased`}
      style={brand as CSSProperties}
      suppressHydrationWarning
    >
      {/* Reveal animations switch on only after hydration (see RevealObserver),
          so content is fully visible if JavaScript is slow or unsupported. */}
      <body id="top">
        <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
        {children}
      </body>
    </html>
  );
}
