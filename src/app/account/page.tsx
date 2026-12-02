import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Repeat, Sparkles } from "lucide-react";
import { requireDonor } from "@/lib/auth";
import { getCampaigns } from "@/lib/campaigns";
import { formatDay, formatTotals, getGivingSummary, getMonthlyGifts } from "@/lib/donor-data";
import { Card, EmptyState, GiftList, PanelHeading, PanelSkeleton, ProjectTile, StatCard } from "./parts";
import { OnboardingForm } from "./forms";

export const metadata = { title: "Overview" };

export default function AccountOverviewPage() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Overview />
    </Suspense>
  );
}

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Nairobi" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

async function Overview() {
  const donor = await requireDonor("/account");
  const [summary, monthly, campaigns] = await Promise.all([
    getGivingSummary(donor.email),
    getMonthlyGifts(donor.email),
    getCampaigns(),
  ]);
  const featured = campaigns.slice(0, 3);
  const year = new Date().getFullYear();

  return (
    <>
      <PanelHeading eyebrow="Overview" title={`${greeting()}${donor.firstName ? `, ${donor.firstName}` : ""}.`}>
        <Link
          href="/donate#give"
          className="inline-flex items-center gap-2 rounded-pill bg-gold-metal px-6 py-3 text-sm font-medium text-ink-950 shadow-[0_10px_30px_-12px_rgb(241_177_15/0.55)] hover:brightness-110"
        >
          Make a donation <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </PanelHeading>

      {!donor.onboarded && (
        <Card className="mb-10 border-gold-500/40 bg-wash-gold">
          <div className="flex items-start gap-4">
            <Sparkles aria-hidden="true" className="mt-1 size-6 shrink-0 text-gold-700" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-3xl">Welcome to your donor account.</h2>
              <p className="mt-2 mb-6 text-ink-700">Two quick choices and you’re set.</p>
              <OnboardingForm defaultName={donor.fullName} />
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard tone="dark" label="Total given" value={formatTotals(summary.totals)} hint={summary.firstGiftDate ? `Since ${formatDay(summary.firstGiftDate)}` : "Your first gift starts the story"} />
        <StatCard tone="gold" label={`Given in ${year}`} value={formatTotals(summary.thisYear)} hint={`${summary.completed.length} gift${summary.completed.length === 1 ? "" : "s"} in total`} />
        <StatCard label="Causes supported" value={summary.programmesSupported} hint="Programmes and projects you’ve given to" />
      </div>

      {monthly.length > 0 && (
        <Card className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Repeat aria-hidden="true" className="size-5 text-green-700" />
              <h2 className="font-display text-2xl">Your monthly giving</h2>
            </div>
            <Link href="/account/monthly" className="text-sm font-medium text-green-700 underline-offset-4 hover:underline">
              Manage
            </Link>
          </div>
          <ul className="mt-4 divide-y divide-ink-950/10">
            {monthly.map((m) => (
              <li key={m.code} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="font-medium">{m.amountLabel} / month</span>
                <span className="text-sm text-ink-500">
                  {m.status === "active" ? `Next gift ${formatDay(m.nextDate)}` : m.status === "non-renewing" ? "Ends after this period" : "Needs attention — update your card"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl">Recent donations</h2>
          {summary.gifts.length > 0 && (
            <Link href="/account/gifts" className="text-sm font-medium text-green-700 underline-offset-4 hover:underline">
              All donations & receipts
            </Link>
          )}
        </div>
        {summary.gifts.length ? (
          <GiftList gifts={summary.gifts.slice(0, 5)} />
        ) : (
          <EmptyState
            title="No donations yet"
            body={`Gifts made with ${donor.email} appear here automatically — including ones made before you created this account.`}
            action={{ href: "/donate#give", label: "Make your first gift" }}
          />
        )}
      </Card>

      {featured.length > 0 && (
        <section className="mt-12">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-3xl">Where you can help now</h2>
            <Link href="/account/projects" className="text-sm font-medium text-green-700 underline-offset-4 hover:underline">
              All projects
            </Link>
          </div>
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {featured.map((p) => (
              <ProjectTile key={p.slug} project={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
