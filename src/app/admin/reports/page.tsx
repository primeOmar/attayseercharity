import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { isCounted, kesFormat, loadDonations, summarize } from "@/lib/admin/analytics";
import { AdminPageHeader, EmptyState, Kpi, LinkButton, Notice, Panel, Table, Td, Th, filterInput, flatParams } from "@/components/admin/ui";
import { BarChart, BarList, DonutChart } from "@/components/admin/charts";
import { FilterBar } from "@/components/admin/controls";
import { PrintButton } from "./print-button";
import { formatShortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports & analytics" };

const iso = (d: Date) => d.toISOString().slice(0, 10);

function presets() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  return [
    { label: "This month", from: iso(new Date(y, m, 1)), to: iso(now) },
    { label: "Last month", from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) },
    { label: "Last 90 days", from: iso(new Date(now.getTime() - 89 * 86_400_000)), to: iso(now) },
    { label: "This year", from: `${y}-01-01`, to: iso(now) },
    { label: "Last year", from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ];
}

export default async function Reports({ searchParams }: PageProps<"/admin/reports">) {
  await requireStaff("reports.view", "/admin/reports");
  const sp = flatParams(await searchParams);
  const now = new Date();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? "") ? sp.from! : `${now.getFullYear()}-01-01`;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? "") ? sp.to! : iso(now);
  const campaign = sp.campaign ?? "";
  const exportQs = new URLSearchParams(Object.entries({ type: "donations", from, to, campaign }).filter(([, v]) => v) as [string, string][]);

  const header = (
    <AdminPageHeader
      title="Reports & analytics"
      description={`Verified giving from ${formatShortDate(from)} to ${formatShortDate(to)}${campaign ? ` · ${campaign === "general" ? "General fund" : campaign}` : ""}. Operational figures from payment-provider records, not audited accounts.`}
      actions={
        <span className="flex flex-wrap gap-2 print:hidden">
          <LinkButton href={`/api/admin/export?${exportQs}`} external>
            <Download aria-hidden="true" /> Export CSV
          </LinkButton>
          <PrintButton />
        </span>
      }
    />
  );
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Reports are built from the donations table in Supabase.</Notice></>;

  let rows = await loadDonations({ from: new Date(`${from}T00:00:00+03:00`), to: new Date(new Date(`${to}T00:00:00+03:00`).getTime() + 86_400_000) });
  if (campaign) rows = rows.filter((r) => (r.campaign ?? "general") === campaign);
  const s = await summarize(rows);
  const { data: projects } = await createSupabaseAdmin().from("projects").select("slug, title").order("title");
  const names = new Map((projects ?? []).map((p) => [p.slug as string, p.title as string]));
  const label = (k: string) => (k === "general" ? "General fund" : (names.get(k) ?? k));

  // Monthly series across the selected range.
  const counted = rows.filter(isCounted);
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  const months: { key: string; label: string; value: number }[] = [];
  for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= end && months.length < 60; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleDateString("en-GB", { month: "short", year: "2-digit" }), value: 0 });
  }
  for (const r of counted) {
    const d = new Date(r.paid_at ?? r.created_at);
    const m = months.find((x) => x.key === `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    if (m) m.value += Math.round((r.currency === "USD" ? r.amount * s.rate : r.amount) - (r.currency === "USD" ? r.refunded_amount * s.rate : r.refunded_amount));
  }
  const campaignRows = s.byCampaign.map((c) => {
    const list = counted.filter((r) => (r.campaign ?? "general") === c.label);
    return { key: c.label, name: label(c.label), net: c.value, gifts: list.length, donors: new Set(list.map((r) => r.email.toLowerCase())).size };
  });

  return (
    <>
      {header}
      <div className="mb-6 flex flex-wrap items-end gap-3 print:hidden">
        <FilterBar>
          <label className="text-xs text-stone-500">From<input type="date" name="from" defaultValue={from} className={cn(filterInput, "mt-1 block")} /></label>
          <label className="text-xs text-stone-500">To<input type="date" name="to" defaultValue={to} className={cn(filterInput, "mt-1 block")} /></label>
          <label className="text-xs text-stone-500">
            Designation
            <select name="campaign" defaultValue={campaign} className={cn(filterInput, "mt-1 block max-w-56")}>
              <option value="">All</option>
              <option value="general">General fund</option>
              {(projects ?? []).map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}
            </select>
          </label>
          <button type="submit" className="h-9 rounded-lg bg-stone-900 px-3 text-sm text-white">Apply</button>
        </FilterBar>
        <div className="flex flex-wrap gap-1">
          {presets().map((p) => (
            <Link key={p.label} href={`/admin/reports?from=${p.from}&to=${p.to}${campaign ? `&campaign=${campaign}` : ""}`} className={cn("rounded-full border px-3 py-1 text-xs", p.from === from && p.to === to ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 text-stone-600 hover:bg-stone-100")}>
              {p.label}
            </Link>
          ))}
        </div>
      </div>

      {s.hasUsd && <div className="mb-6"><Notice tone="blue" title="Currency">USD gifts are converted to KES at {s.rate.toFixed(2)} for totals (estimate). The CSV keeps original currencies.</Notice></div>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Gross donations" value={kesFormat(s.gross)} tone="green" hint={`${s.giftCount.toLocaleString()} successful gifts`} />
        <Kpi label="Processing fees" value={kesFormat(s.fees)} hint="Charged by the payment provider" />
        <Kpi label="Refunds" value={kesFormat(s.refunds)} tone={s.refunds ? "red" : "neutral"} />
        <Kpi label="Net received" value={kesFormat(s.net)} tone="gold" hint="Gross − refunds − fees" />
        <Kpi label="Donors" value={s.donorCount.toLocaleString()} />
        <Kpi label="Average gift" value={s.giftCount ? kesFormat(s.gross / s.giftCount) : "—"} />
        <Kpi label="Pending / failed" value={`${s.pending} / ${s.failed}`} hint="Not counted in totals" />
        <Kpi label="Cancelled" value={s.cancelled} />
      </div>

      {s.giftCount === 0 ? (
        <Panel><EmptyState title="No verified donations in this period" body="Try a wider date range." /></Panel>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Net donations by month" className="xl:col-span-2">
            <BarChart data={months} caption="Net donations by month in the selected period" format={kesFormat} />
          </Panel>
          <Panel title="By designation" padded={false} className="xl:col-span-2">
            <div className="px-4 sm:px-5">
              <Table>
                <thead><tr><Th>Campaign / fund</Th><Th className="text-right">Gifts</Th><Th className="text-right">Donors</Th><Th className="text-right">Net (KES)</Th></tr></thead>
                <tbody>
                  {campaignRows.map((c) => (
                    <tr key={c.key}>
                      <Td className="font-medium text-stone-900">{c.name}</Td>
                      <Td className="text-right tabular-nums">{c.gifts}</Td>
                      <Td className="text-right tabular-nums">{c.donors}</Td>
                      <Td className="text-right tabular-nums">{kesFormat(c.net)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Panel>
          <Panel title="Payment methods"><DonutChart data={s.byChannel} caption="Net donations by payment method" format={kesFormat} /></Panel>
          <Panel title="Local vs international"><DonutChart data={s.localVsInternational} caption="Local versus international" format={kesFormat} /></Panel>
          <Panel title="Recurring vs one-time"><DonutChart data={s.recurringVsOneTime} caption="Monthly versus one-time" format={kesFormat} /></Panel>
          <Panel title="By currency chosen"><BarList data={s.byCurrency} format={kesFormat} /></Panel>
          {s.byYear.length > 1 && <Panel title="By year" className="xl:col-span-2"><BarList data={s.byYear} format={kesFormat} /></Panel>}
        </div>
      )}
      <p className="mt-8 hidden text-xs text-stone-500 print:block">Generated {new Date().toLocaleString("en-GB", { timeZone: "Africa/Nairobi" })} (EAT) from verified payment-provider records.</p>
    </>
  );
}
