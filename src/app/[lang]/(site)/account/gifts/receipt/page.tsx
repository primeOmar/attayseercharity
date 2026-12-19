import { Suspense } from "react";
import { Link } from "@/i18n/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireDonor } from "@/lib/auth";
import { formatDay, getGivingSummary } from "@/lib/donor-data";
import { site } from "@/content/site";
import { builtIn } from "@/content/localized";
import { getDictionary, getLocale } from "@/i18n/server";
import { LogoMark } from "@/components/ui/logo";
import { PanelSkeleton } from "../../parts";
import { PrintButton } from "./print-button";

export async function generateMetadata() {
  return { title: (await getDictionary()).account.receipt.title };
}

/** /account/gifts/receipt?ref=… (query, not a path segment, so the page shell stays static). */
export default function ReceiptPage({ searchParams }: PageProps<"/[lang]/account/gifts/receipt">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Receipt searchParams={searchParams} />
    </Suspense>
  );
}

async function Receipt({ searchParams }: Pick<PageProps<"/[lang]/account/gifts/receipt">, "searchParams">) {
  const { ref } = await searchParams;
  const reference = typeof ref === "string" ? ref : "";
  const donor = await requireDonor("/account/gifts");
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.account.receipt;
  const words = builtIn(locale).site;
  // Only gifts made with the donor's own (verified) email can be found here.
  const gift = (await getGivingSummary(donor.email, locale)).gifts.find((g) => g.reference === reference);
  if (!gift || gift.status !== "Completed") notFound();

  const rows: [string, string][] = [
    [t.number, gift.reference],
    [t.dateReceived, formatDay(gift.date, locale)],
    [t.donor, donor.fullName ? `${donor.fullName} (${donor.email})` : donor.email],
    [t.amount, gift.amountLabel],
    [t.type, gift.kind === "Monthly" ? t.monthlyGift : t.oneTimeGift],
    [t.designation, gift.designation],
    [t.method, t.via(gift.channel)],
  ];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href="/account/gifts" className="inline-flex items-center gap-2 text-sm font-medium text-ink-700 hover:text-green-700">
          <ArrowLeft aria-hidden="true" className="size-4" /> {t.all}
        </Link>
        <PrintButton label={t.print} />
      </div>

      <article className="receipt rounded-lg border border-ink-950/10 bg-white p-6 sm:p-12 print:border-0 print:p-0">
        <span aria-hidden="true" className="block h-1 rounded-full bg-brand-stripe" />
        <header className="mt-8 flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            <LogoMark className="h-14" />
            <div>
              <p className="font-display text-2xl leading-tight">{words.name}</p>
              <p className="text-sm text-ink-500">{t.registration(site.registration)}</p>
            </div>
          </div>
          <div className="text-start sm:text-end">
            <p className="eyebrow text-green-700">{t.heading}</p>
            <p dir="ltr" className="mt-1 font-mono text-sm break-all text-ink-700">{gift.reference}</p>
          </div>
        </header>

        <p className="mt-10 font-display text-[clamp(2.25rem,1.8rem+2vw,3.5rem)] leading-none">{gift.amountLabel}</p>
        <p className="mt-3 text-ink-700">{t.received(formatDay(gift.date, locale))}</p>

        <dl className="mt-10 divide-y divide-ink-950/10 border-y border-ink-950/10">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="text-sm text-ink-500">{k}</dt>
              <dd className="min-w-0 [overflow-wrap:anywhere]">{v}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-8 text-sm leading-relaxed text-ink-700">
          {t.thanks(words.name)}
        </p>
        <footer className="mt-8 text-xs leading-relaxed text-ink-500">
          {words.address} · <span dir="ltr">{site.contact.email} · {site.contact.phone}</span>
        </footer>
      </article>
    </>
  );
}
