import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireDonor } from "@/lib/auth";
import { formatDay, getGivingSummary } from "@/lib/donor-data";
import { site } from "@/content/site";
import { LogoMark } from "@/components/ui/logo";
import { PanelSkeleton } from "../../parts";
import { PrintButton } from "./print-button";

export const metadata = { title: "Receipt" };

/** /account/gifts/receipt?ref=… (query, not a path segment, so the page shell stays static). */
export default function ReceiptPage({ searchParams }: PageProps<"/account/gifts/receipt">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={4} />}>
      <Receipt searchParams={searchParams} />
    </Suspense>
  );
}

async function Receipt({ searchParams }: Pick<PageProps<"/account/gifts/receipt">, "searchParams">) {
  const { ref } = await searchParams;
  const reference = typeof ref === "string" ? ref : "";
  const donor = await requireDonor("/account/gifts");
  // Only gifts made with the donor's own (verified) email can be found here.
  const gift = (await getGivingSummary(donor.email)).gifts.find((g) => g.reference === reference);
  if (!gift || gift.status !== "Completed") notFound();

  const rows: [string, string][] = [
    ["Receipt number", gift.reference],
    ["Date received", formatDay(gift.date)],
    ["Donor", donor.fullName ? `${donor.fullName} (${donor.email})` : donor.email],
    ["Amount", gift.amountLabel],
    ["Type", gift.kind === "Monthly" ? "Monthly gift" : "One-time gift"],
    ["Designation", gift.designation],
    ["Payment method", `${gift.channel} via Paystack`],
  ];

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href="/account/gifts" className="inline-flex items-center gap-2 text-sm font-medium text-ink-700 hover:text-green-700">
          <ArrowLeft aria-hidden="true" className="size-4" /> All donations
        </Link>
        <PrintButton />
      </div>

      <article className="receipt rounded-lg border border-ink-950/10 bg-white p-6 sm:p-12 print:border-0 print:p-0">
        <span aria-hidden="true" className="block h-1 rounded-full bg-brand-stripe" />
        <header className="mt-8 flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            <LogoMark className="h-14" />
            <div>
              <p className="font-display text-2xl leading-tight">{site.name}</p>
              <p className="text-sm text-ink-500">Registration No. {site.registration}</p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="eyebrow text-green-700">Donation receipt</p>
            <p className="mt-1 font-mono text-sm break-all text-ink-700">{gift.reference}</p>
          </div>
        </header>

        <p className="mt-10 font-display text-[clamp(2.25rem,1.8rem+2vw,3.5rem)] leading-none">{gift.amountLabel}</p>
        <p className="mt-3 text-ink-700">Received with thanks on {formatDay(gift.date)}.</p>

        <dl className="mt-10 divide-y divide-ink-950/10 border-y border-ink-950/10">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="text-sm text-ink-500">{k}</dt>
              <dd className="min-w-0 [overflow-wrap:anywhere]">{v}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-8 text-sm leading-relaxed text-ink-700">
          Thank you for supporting {site.name}. This receipt confirms a voluntary donation; no goods or services were provided in return.
        </p>
        <footer className="mt-8 text-xs leading-relaxed text-ink-500">
          {site.contact.address} · {site.contact.email} · {site.contact.phone}
        </footer>
      </article>
    </>
  );
}
