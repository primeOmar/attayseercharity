import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { Link } from "@/i18n/link";
import { Suspense } from "react";
import { builtIn } from "@/content/localized";
import { getDictionary, getLocale } from "@/i18n/server";
import { getPrograms } from "@/lib/content/public";
import { getCampaigns } from "@/lib/campaigns";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { ContactCards } from "@/components/contact/contact-cards";
import { CampaignCard } from "@/components/campaigns/campaign-card";
import { pad2 } from "@/lib/utils";
import { DonateForm, DonateFormFromQuery } from "@/components/donation/donate-form";
import { paymentSettings } from "@/lib/payment-settings";
import { paystackConfigured, paystackTestMode, paystackUsdEnabled } from "@/lib/paystack";
import { usdToKesRate } from "@/lib/fx";

export const generateMetadata = () => builtInMetadata("donate");


/**
 * Online giving via Paystack (hosted checkout — see app/donate/actions.ts).
 * The page stays static; only the query-string pre-fill is read on the client.
 */
export default async function SupportPage() {
  const [route, causes, t, locale] = await Promise.all([getRoute("donate"), getPrograms(), getDictionary(), getLocale()]);
  const campaigns = await getCampaigns(locale);
  const { donationProcess } = builtIn(locale);
  const designations = [
    ...causes.map((c) => ({ value: c.slug, label: c.title, group: "Programmes" as const })),
    ...campaigns.map((c) => ({ value: c.slug, label: c.title, group: "Initiatives" as const })),
  ];
  const d = t.donate;
  const pay = await paymentSettings();
  const formProps = {
    enabled: paystackConfigured() && pay.enabled,
    currencies: pay.currencies,
    presets: pay.presets,
    monthly: pay.monthly,
    testMode: paystackTestMode(),
    // Cached for hours (use cache), so the page stays static.
    usdRate: paystackUsdEnabled() ? null : await usdToKesRate(),
    designations,
  };

  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />

      <PageSection
        id="give"
        eyebrow={d.giveEyebrow}
        title={d.giveTitle}
        intro={d.giveIntro}
        tone="warm"
      >
        <div className="max-w-2xl">
          {/* useSearchParams needs a Suspense boundary; the fallback is the same form, unfilled. */}
          <Suspense fallback={<DonateForm {...formProps} />}>
            <DonateFormFromQuery {...formProps} />
          </Suspense>
        </div>
      </PageSection>

      <PageSection
        eyebrow={d.otherEyebrow}
        title={d.otherTitle}
        intro={d.otherIntro}
        tone="light"
      >
        <ContactCards subject={d.otherSubject} />
      </PageSection>

      <PageSection eyebrow={d.howEyebrow} tone="light">
        <ol className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-5">
          {donationProcess.map((s, i) => (
            <li key={s.id} data-reveal data-reveal-delay={i * 80} className="border-t border-ink-950/15 py-7">
              <span className="eyebrow text-red-600 tabular-nums">{pad2(i + 1)}</span>
              <h3 className="mt-3 font-display text-3xl">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-700">{s.description}</p>
            </li>
          ))}
        </ol>
      </PageSection>

      <PageSection eyebrow={d.whereEyebrow} title={d.whereTitle} tone="sand">
        <ul className="flex flex-wrap gap-3">
          {causes.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/causes/${c.slug}`}
                className="inline-flex rounded-pill border border-ink-950/20 px-5 py-2.5 text-ink-950 transition-colors hover:border-green-700 hover:bg-green-700 hover:text-ivory-50"
              >
                {c.title}
              </Link>
            </li>
          ))}
        </ul>
      </PageSection>

      <PageSection eyebrow={d.initiativesEyebrow} tone="dark">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((c) => (
            <CampaignCard key={c.slug} campaign={c} className="h-full" />
          ))}
        </div>
      </PageSection>

      <PageCta />
    </>
  );
}
