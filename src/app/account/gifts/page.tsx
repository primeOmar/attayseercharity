import { Suspense } from "react";
import { requireDonor } from "@/lib/auth";
import { formatTotals, getGivingSummary } from "@/lib/donor-data";
import { Card, EmptyState, GiftList, PanelHeading, PanelSkeleton } from "../parts";

export const metadata = { title: "Donations & receipts" };

export default function GiftsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <Gifts />
    </Suspense>
  );
}

async function Gifts() {
  const donor = await requireDonor("/account/gifts");
  const summary = await getGivingSummary(donor.email);
  return (
    <>
      <PanelHeading eyebrow="History" title="Donations & receipts" />
      {summary.gifts.length ? (
        <Card>
          <p className="mb-4 text-sm text-ink-500">
            {summary.completed.length} completed gift{summary.completed.length === 1 ? "" : "s"} · {formatTotals(summary.totals)} in total. Select a gift for
            its receipt.
          </p>
          <GiftList gifts={summary.gifts} />
        </Card>
      ) : (
        <EmptyState
          title="No donations yet"
          body={`Gifts made with ${donor.email} will appear here with a receipt for each.`}
          action={{ href: "/donate#give", label: "Make a donation" }}
        />
      )}
    </>
  );
}
