import { getDocument } from "@/lib/content/store";
import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { getDictionary } from "@/i18n/server";

export const generateMetadata = () => builtInMetadata("privacy");

export default async function PrivacyPage() {
  const route = await getRoute("privacy");
  const [privacy, t] = await Promise.all([
    getDocument("privacy") as Promise<{ updated: string; sections: { title: string; body: string }[] }>,
    getDictionary(),
  ]);
  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} />
      <PageIntro html={route.intro} />

      <PageSection tone="light">
        <div className="max-w-3xl">
          <p className="text-sm text-ink-500">{t.privacyPage.updated(privacy.updated)}</p>
          <div className="mt-10 space-y-12">
            {privacy.sections.map((s, i) => (
              <section key={s.title} aria-labelledby={`privacy-${i}`}>
                <h2 id={`privacy-${i}`} className="font-display text-3xl">
                  {s.title}
                </h2>
                <p className="mt-3 text-lg leading-relaxed text-ink-700">{s.body}</p>
              </section>
            ))}
          </div>
        </div>
      </PageSection>

      <PageCta />
    </>
  );
}

