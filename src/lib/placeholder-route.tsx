import type { Metadata } from "next";
import type { BuiltInPageKey } from "@/lib/content/documents";
import { routes } from "@/content/routes";
import { getRoute } from "@/lib/page-route";
import { pageMetadata } from "@/lib/seo";
import { getLocale } from "@/i18n/server";
import { PagePlaceholder } from "@/components/layout/page-placeholder";

/** Builds metadata + page component for a not-yet-built route. */
export function placeholderRoute(key: BuiltInPageKey) {
  async function generateMetadata(): Promise<Metadata> {
    const [route, locale] = await Promise.all([getRoute(key), getLocale()]);
    return pageMetadata({
      locale,
      title: route.eyebrow,
      description: route.description,
      path: route.path,
      image: route.image,
      noIndex: !routes[key].ready,
    });
  }

  async function Page() {
    const route = await getRoute(key);
    return (
      <PagePlaceholder
        eyebrow={route.eyebrow}
        title={route.title}
        description={route.description}
        path={route.path}
        image={route.image}
        phase={routes[key].phase}
      />
    );
  }

  return { generateMetadata, Page };
}
