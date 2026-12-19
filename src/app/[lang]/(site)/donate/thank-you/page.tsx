import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { getRoute } from "@/lib/page-route";
import { getDictionary, getLocale } from "@/i18n/server";
import type { Dictionary } from "@/i18n/dictionaries";
import { getPrograms } from "@/lib/content/public";
import { getCampaigns } from "@/lib/campaigns";
import { site } from "@/content/site";
import { PageHeader } from "@/components/layout/page-shell";
import { ButtonLink } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";
import { fromSubunit, PaystackError, verifyTransaction, type PaystackTx, type VerifiedTransaction } from "@/lib/paystack";
import { recordTransaction } from "@/lib/donations";
import { after } from "next/server";
import { formatCurrency } from "@/lib/utils";
import type { CurrencyCode } from "@/types/content";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  return pageMetadata({
    title: t.donate.thanks.metaTitle,
    description: t.donate.thanks.metaDescription,
    path: "/donate/thank-you",
    noIndex: true,
    locale,
  });
}

/**
 * Paystack returns the donor here with ?reference=… (and ?trxref=…).
 * We never trust the URL: the outcome shown comes from Paystack's verify API.
 */
export default async function ThankYouPage({ searchParams }: PageProps<"/[lang]/donate/thank-you">) {
  const [dict, donate] = await Promise.all([getDictionary(), getRoute("donate")]);
  const t = dict.donate.thanks;
  return (
    <>
      <PageHeader
        eyebrow={t.eyebrow}
        title={t.title}
        path="/donate/thank-you"
        image={donate.image}
        crumbs={[
          { name: dict.common.home, path: "/" },
          { name: donate.eyebrow, path: "/donate" },
          { name: t.crumb, path: "/donate/thank-you" },
        ]}
      />
      <section className="bg-wash-green py-[calc(var(--spacing-section)*0.7)] text-ink-950">
        <div className="container-site max-w-3xl">
          <Suspense fallback={<Card t={dict} tone="pending" title={t.confirming} body={t.moment} />}>
            <Outcome searchParams={searchParams} t={dict} />
          </Suspense>
        </div>
      </section>
    </>
  );
}

async function Outcome({ searchParams, t: dict }: Pick<PageProps<"/[lang]/donate/thank-you">, "searchParams"> & { t: Dictionary }) {
  const t = dict.donate.thanks;
  const q = await searchParams;
  const raw = q.reference ?? q.trxref;
  const reference = typeof raw === "string" ? raw.slice(0, 100) : "";

  if (!reference) {
    return <Card t={dict} tone="failed" title={t.notFoundTitle} body={t.notFoundBody} />;
  }

  let tx: VerifiedTransaction | null = null;
  try {
    tx = await verifyTransaction(reference);
    // Keep the admin donations table in step even if the webhook is slow.
    const verified = tx;
    after(() => recordTransaction(verified as unknown as PaystackTx));
  } catch (err) {
    if (!(err instanceof PaystackError)) console.error("[thank-you]", err);
  }

  if (!tx) {
    return (
      <Card
        t={dict}
        tone="pending"
        title={t.stillTitle}
        body={t.stillBody}
        reference={reference}
      />
    );
  }

  if (tx.status === "success") {
    const charged = formatCurrency(fromSubunit(tx.amount), tx.currency as CurrencyCode);
    const pledged = tx.metadata?.pledged_currency === "USD" && tx.metadata.pledged_amount;
    const amount = pledged ? t.chargedAs(formatCurrency(pledged, "USD"), charged) : charged;
    const name = tx.metadata?.donor_name?.split(" ")[0];
    const designation = tx.metadata?.designation;
    const destination =
      [...(await getPrograms()), ...(await getCampaigns(await getLocale()))].find((c) => c.slug === designation)?.title ?? t.general;
    return (
      <Card
        t={dict}
        tone="success"
        title={name ? t.thankName(name) : t.thankGift}
        body={t.received(amount, tx.metadata?.frequency === "monthly", destination, tx.customer.email)}
        reference={tx.reference}
      />
    );
  }

  if (["ongoing", "pending", "processing", "queued"].includes(tx.status)) {
    return (
      <Card
        t={dict}
        tone="pending"
        title={t.processingTitle}
        body={t.processingBody}
        reference={tx.reference}
      />
    );
  }

  return (
    <Card
      t={dict}
      tone="failed"
      title={t.failedTitle}
      body={t.failedBody}
      reference={tx.reference}
      retry
    />
  );
}

const tones = {
  success: { Icon: CheckCircle2, color: "text-green-700" },
  pending: { Icon: Clock, color: "text-gold-700" },
  failed: { Icon: XCircle, color: "text-red-600" },
} as const;

function Card({
  t,
  tone,
  title,
  body,
  reference,
  retry,
}: {
  t: Dictionary;
  tone: keyof typeof tones;
  title: string;
  body: string;
  reference?: string;
  retry?: boolean;
}) {
  const { Icon, color } = tones[tone];
  return (
    <div role="status" className="rounded-lg bg-white p-6 shadow-[0_40px_80px_-40px_rgb(11_10_8/0.3)] sm:p-10">
      <Icon aria-hidden="true" className={`size-10 ${color}`} />
      <h2 className="mt-5 font-display text-display-sm">{title}</h2>
      <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-700">{body}</p>
      {reference && (
        <p className="mt-6 text-sm text-ink-500">
          {t.donate.thanks.reference} <span dir="ltr" className="font-mono break-all text-ink-700">{reference}</span>
        </p>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        {retry ? (
          <ButtonLink href="/donate#give">{t.donate.thanks.retry}</ButtonLink>
        ) : (
          <ButtonLink href="/impact">{t.donate.thanks.impact}</ButtonLink>
        )}
        <ButtonLink href={`mailto:${site.contact.email}`} variant="ghost-dark" arrow={false}>
          {t.common.contactUs}
        </ButtonLink>
      </div>
    </div>
  );
}
