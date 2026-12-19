import { Suspense } from "react";
import { requireDonor } from "@/lib/auth";
import { formatTotals, getGivingSummary } from "@/lib/donor-data";
import { Card, EmptyState, GiftList, PanelHeading, PanelSkeleton } from "../parts";
import { getDictionary, getLocale } from "@/i18n/server";

export async function generateMetadata() {
  return { title: (await getDictionary()).account.nav.gifts };
}

export default function GiftsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <Gifts />
    </Suspense>
  );
}

async function Gifts() {
  const donor = await requireDonor("/account/gifts");
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.account;
  const summary = await getGivingSummary(donor.email, locale);
  return (
    <>
      <PanelHeading eyebrow={t.gifts.eyebrow} title={t.nav.gifts} />
      {summary.gifts.length ? (
        <Card>
          <p className="mb-4 text-sm text-ink-500">
            {t.gifts.summary(summary.completed.length, formatTotals(summary.totals))}
          </p>
          <GiftList gifts={summary.gifts} />
        </Card>
      ) : (
        <EmptyState
          title={t.overview.noDonations}
          body={t.gifts.emptyBody(donor.email)}
          action={{ href: "/donate#give", label: t.overview.donate }}
        />
      )}
    </>
  );
}
