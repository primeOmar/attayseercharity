import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { Link } from "@/i18n/link";
import { FileText } from "lucide-react";
import { site } from "@/content/site";
import { builtIn } from "@/content/localized";
import { getLeadership } from "@/lib/content/public";
import { getDictionary, getLocale } from "@/i18n/server";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { pad2 } from "@/lib/utils";
import { Photo } from "@/components/ui/photo";

export const generateMetadata = () => builtInMetadata("transparency");

export default async function TransparencyPage() {
  const [route, leadership, t, locale] = await Promise.all([getRoute("transparency"), getLeadership(), getDictionary(), getLocale()]);
  const { transparency, site: words } = builtIn(locale);
  const registration = [
    { label: t.legal.registeredName, value: words.name },
    { label: t.legal.structure, value: words.legal.structure },
    { label: t.legal.country, value: t.legal.countryValue },
    { label: t.legal.companyRegistrationNo, value: site.registration },
    { label: t.legal.authority, value: words.legal.authority },
    { label: t.legal.incorporationDate, value: words.legal.incorporated },
  ];

  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      <PageSection eyebrow={t.transparencyPage.commitment} intro={transparency.body} tone="light">
        <ol className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">
          {transparency.commitments.map((c, i) => (
            <li key={c.title} data-reveal data-reveal-delay={i * 80} className="border-t border-ink-950/15 py-7">
              <span className="eyebrow text-red-600 tabular-nums">{pad2(i + 1)}</span>
              <h2 className="mt-3 font-display text-[1.9rem] leading-tight">{c.title}</h2>
              <p className="mt-2 leading-relaxed text-ink-700">{c.body}</p>
            </li>
          ))}
        </ol>
      </PageSection>

      <PageSection id="registration" eyebrow={t.transparencyPage.registrationEyebrow} title={t.transparencyPage.registrationTitle} tone="sand">
        <dl className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {registration.map((r) => (
            <div key={r.label} data-reveal className="border-t border-ink-950/15 py-5">
              <dt className="text-sm font-medium tracking-wide text-ink-500 uppercase">{r.label}</dt>
              <dd className="mt-2 text-lg">{r.value}</dd>
            </div>
          ))}
        </dl>
      </PageSection>

      <PageSection
        id="governance"
        eyebrow={t.transparencyPage.governance}
        title={t.transparencyPage.boardTitle}
        intro={t.transparencyPage.governanceIntro}
        tone="light"
      >
        <ul className="divide-y divide-ink-950/10 border-y border-ink-950/10">
          {leadership.map((p) => (
            <li key={p.name} data-reveal className="flex items-center gap-4 py-5 sm:gap-6">
              <div className="relative size-14 shrink-0 overflow-hidden rounded-full bg-ink-950/5 sm:size-16">
                {p.photo && <Photo image={p.photo} alt="" fill sizes="4rem" className="object-cover object-top" />}
              </div>
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="font-display text-xl sm:text-2xl">{p.name}</span>
                <span className="text-sm font-medium tracking-wide text-green-700 uppercase">{p.role}</span>
              </div>
            </li>
          ))}
        </ul>
      </PageSection>

      <PageSection
        id="reports"
        eyebrow={t.transparencyPage.reportsEyebrow}
        intro={t.transparencyPage.reportsIntro}
        tone="warm"
      >
        <ul className="divide-y divide-ink-950/10 rounded-photo bg-ivory-50 px-6 sm:px-8">
          {transparency.reports.map((r) => (
            <li key={r.title} className="flex items-center gap-4 py-5">
              <FileText aria-hidden="true" className="size-5 shrink-0 text-ink-500" />
              <span className="flex-1">
                <span className="block font-medium">{r.title}</span>
                <span className="text-sm text-ink-500">{r.period}</span>
              </span>
              {r.status === "available" && r.href ? (
                <a href={r.href} className="text-sm font-medium underline underline-offset-4">
                  {t.common.download}
                </a>
              ) : (
                <span className="rounded-pill bg-ink-950/5 px-3 py-1 text-xs font-medium text-ink-700">{t.common.comingSoon}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-8 leading-relaxed text-ink-700">
          {t.transparencyPage.seeDelivered}{" "}
          <Link href="/impact#activities" className="font-medium underline underline-offset-4 hover:text-green-700">
            {t.transparencyPage.activityReports}
          </Link>
          {t.transparencyPage.andRead}{" "}
          <Link href="/privacy" className="font-medium underline underline-offset-4 hover:text-green-700">
            {t.transparencyPage.privacyNotice}
          </Link>
          .
        </p>
      </PageSection>

      <PageCta title={t.transparencyPage.ctaTitle} body={t.transparencyPage.ctaBody(site.contact.email)} />
    </>
  );
}
