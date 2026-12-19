import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { getDocument } from "@/lib/content/store";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const seo = (await getDocument("seo")) as { indexing?: boolean; extraDisallow?: string[] };
  if (seo.indexing === false) return { rules: { userAgent: "*", disallow: "/" } };
  const extra = (seo.extraDisallow ?? []).filter((p) => typeof p === "string" && p.startsWith("/"));
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private / transactional areas never belong in search results.
      disallow: [
        "/admin",
        "/api/",
        // Both languages of each private page (English is unprefixed).
        ...["/account", "/login", "/unsubscribe", "/donate/thank-you"].flatMap((p) => [p, `/ar${p}`]),
        ...extra,
      ],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
