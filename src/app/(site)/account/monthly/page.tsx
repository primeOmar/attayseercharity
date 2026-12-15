import { Suspense } from "react";
import { CalendarClock, CreditCard } from "lucide-react";
import { requireDonor } from "@/lib/auth";
import { formatDay, getMonthlyGifts } from "@/lib/donor-data";
import { Card, EmptyState, PanelHeading, PanelSkeleton } from "../parts";
import { openManageLink } from "../actions";

export const metadata = { title: "Monthly giving" };

export default function MonthlyPage({ searchParams }: PageProps<"/account/monthly">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={2} />}>
      <Monthly searchParams={searchParams} />
    </Suspense>
  );
}

const statusLabel = {
  active: { text: "Active", cls: "bg-green-700/10 text-green-700" },
  "non-renewing": { text: "Ending", cls: "bg-ink-950/10 text-ink-700" },
  attention: { text: "Needs attention", cls: "bg-red-600/10 text-red-700" },
} as const;

async function Monthly({ searchParams }: Pick<PageProps<"/account/monthly">, "searchParams">) {
  const donor = await requireDonor("/account/monthly");
  const [gifts, q] = await Promise.all([getMonthlyGifts(donor.email), searchParams]);

  return (
    <>
      <PanelHeading eyebrow="Recurring" title="Monthly giving" />
      {q.manage === "unavailable" && (
        <p className="mb-6 rounded-md bg-wash-red px-4 py-3 text-sm text-red-700">
          We couldn’t open the management page just now. Please try again, or contact us and we’ll help.
        </p>
      )}
      {gifts.length ? (
        <div className="grid gap-6">
          {gifts.map((g) => (
            <Card key={g.code}>
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="min-w-0">
                  <span className={`rounded-pill px-2.5 py-1 text-xs font-medium ${statusLabel[g.status].cls}`}>{statusLabel[g.status].text}</span>
                  <p className="mt-4 font-display text-4xl">
                    {g.amountLabel}
                    <span className="text-2xl text-ink-500"> / month</span>
                  </p>
                  <p className="mt-3 flex items-center gap-2 text-ink-700">
                    <CalendarClock aria-hidden="true" className="size-4 text-green-700" />
                    {g.status === "active"
                      ? `Next gift on ${formatDay(g.nextDate)} — we’ll email you a few days before.`
                      : g.status === "non-renewing"
                        ? "Cancelled — no further gifts will be taken."
                        : "The last payment didn’t go through. Update your card to keep your gift going."}
                  </p>
                </div>
                <form action={openManageLink}>
                  <input type="hidden" name="code" value={g.code} />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-pill bg-ink-950 px-6 py-3 text-sm font-medium text-ivory-50 hover:bg-green-700"
                  >
                    <CreditCard aria-hidden="true" className="size-4" />
                    Update card or cancel
                  </button>
                </form>
              </div>
            </Card>
          ))}
          <p className="text-sm text-ink-500">
            “Update card or cancel” opens Paystack’s secure page. To change the amount, start a new monthly gift and cancel the old one.
          </p>
        </div>
      ) : (
        <EmptyState
          title="No monthly gift yet"
          body="A monthly gift gives our programmes steady support all year. You can stop or change it at any time."
          action={{ href: "/donate?frequency=monthly#give", label: "Start a monthly gift" }}
        />
      )}
    </>
  );
}
