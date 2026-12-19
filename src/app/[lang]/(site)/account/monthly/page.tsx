import { Suspense } from "react";
import { CalendarClock, CreditCard } from "lucide-react";
import { requireDonor } from "@/lib/auth";
import { formatDay, getMonthlyGifts } from "@/lib/donor-data";
import { Card, EmptyState, PanelHeading, PanelSkeleton } from "../parts";
import { openManageLink } from "../actions";
import { getDictionary, getLocale } from "@/i18n/server";

export async function generateMetadata() {
  return { title: (await getDictionary()).account.nav.monthly };
}

export default function MonthlyPage({ searchParams }: PageProps<"/[lang]/account/monthly">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={2} />}>
      <Monthly searchParams={searchParams} />
    </Suspense>
  );
}

const statusClass = {
  active: "bg-green-700/10 text-green-700",
  "non-renewing": "bg-ink-950/10 text-ink-700",
  attention: "bg-red-600/10 text-red-700",
} as const;

async function Monthly({ searchParams }: Pick<PageProps<"/[lang]/account/monthly">, "searchParams">) {
  const donor = await requireDonor("/account/monthly");
  const [gifts, q, dict, locale] = await Promise.all([getMonthlyGifts(donor.email), searchParams, getDictionary(), getLocale()]);
  const t = dict.account.monthly;

  return (
    <>
      <PanelHeading eyebrow={t.eyebrow} title={dict.account.nav.monthly} />
      {q.manage === "unavailable" && (
        <p className="mb-6 rounded-md bg-wash-red px-4 py-3 text-sm text-red-700">
          {t.unavailable}
        </p>
      )}
      {gifts.length ? (
        <div className="grid gap-6">
          {gifts.map((g) => (
            <Card key={g.code}>
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div className="min-w-0">
                  <span className={`rounded-pill px-2.5 py-1 text-xs font-medium ${statusClass[g.status]}`}>{t.statuses[g.status]}</span>
                  <p className="mt-4 font-display text-4xl">
                    {g.amountLabel}
                    <span className="text-2xl text-ink-500">{t.perMonth}</span>
                  </p>
                  <p className="mt-3 flex items-center gap-2 text-ink-700">
                    <CalendarClock aria-hidden="true" className="size-4 text-green-700" />
                    {g.status === "active"
                      ? t.next(formatDay(g.nextDate, locale))
                      : g.status === "non-renewing"
                        ? t.cancelled
                        : t.failed}
                  </p>
                </div>
                <form action={openManageLink}>
                  <input type="hidden" name="code" value={g.code} />
                  <input type="hidden" name="locale" value={locale} />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-pill bg-ink-950 px-6 py-3 text-sm font-medium text-ivory-50 hover:bg-green-700"
                  >
                    <CreditCard aria-hidden="true" className="size-4" />
                    {t.manage}
                  </button>
                </form>
              </div>
            </Card>
          ))}
          <p className="text-sm text-ink-500">
            {t.note}
          </p>
        </div>
      ) : (
        <EmptyState
          title={t.emptyTitle}
          body={t.emptyBody}
          action={{ href: "/donate?frequency=monthly#give", label: t.start }}
        />
      )}
    </>
  );
}
