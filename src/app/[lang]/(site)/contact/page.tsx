import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { site } from "@/content/site";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { ContactCards } from "@/components/contact/contact-cards";
import { getDictionary, getLocale } from "@/i18n/server";
import { builtIn } from "@/content/localized";

export const generateMetadata = () => builtInMetadata("contact");

export default async function ContactPage() {
  const [route, t, locale] = await Promise.all([getRoute("contact"), getDictionary(), getLocale()]);
  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      <PageSection
        eyebrow={t.contactPage.eyebrow}
        intro={t.contactPage.intro}
        tone="warm"
      >
        <ContactCards subject={t.contactPage.subject} />
      </PageSection>

      <PageSection eyebrow={t.contactPage.registration} tone="light">
        <dl className="grid gap-x-10 sm:grid-cols-3">
          {[
            { label: t.legal.registeredName, value: builtIn(locale).site.name },
            { label: t.legal.foundationRegistrationNo, value: site.registration },
            { label: t.legal.website, value: "www.attayseer.org" },
          ].map((r) => (
            <div key={r.label} data-reveal className="border-t border-ink-950/15 py-5">
              <dt className="text-sm font-medium tracking-wide text-ink-500 uppercase">{r.label}</dt>
              <dd className="mt-2 text-lg">{r.value}</dd>
            </div>
          ))}
        </dl>
      </PageSection>

      <PageCta />
    </>
  );
}
