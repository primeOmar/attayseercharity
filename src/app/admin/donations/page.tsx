import type { Metadata } from "next";
import Link from "next/link";
import { Download, RefreshCw } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { channelLabel } from "@/lib/admin/analytics";
import { money } from "@/lib/admin/campaign-stats";
import { formatDateTime } from "@/lib/dates";
import { AdminPageHeader, EmptyState, LinkButton, Notice, Pagination, Panel, StatusBadge, Table, Td, Th, filterInput, flatParams, pageNumber } from "@/components/admin/ui";
import { FilterBar, SubmitButton } from "@/components/admin/controls";
import { syncWithProvider } from "./actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Donations" };

const PAGE = 50;
const SORTS = { date: "created_at", amount: "amount", donor: "email" } as const;

export default async function Donations({ searchParams }: PageProps<"/admin/donations">) {
  const staff = await requireStaff("donations.view", "/admin/donations");
  const sp = flatParams(await searchParams);
  const exportQs = new URLSearchParams(Object.entries({ type: "donations", from: sp.from, to: sp.to, status: sp.status, campaign: sp.campaign }).filter(([, v]) => v) as [string, string][]);

  const header = (
    <AdminPageHeader
      title="Donations"
      description="Every payment as confirmed by the payment provider. Statuses cannot be edited by hand; use Re-verify to refresh one from Paystack."
      actions={
        <>
          {can(staff.role, "donations.reconcile") && (
            <form action={syncWithProvider}>
              <input type="hidden" name="back" value="/admin/donations" />
              <input type="hidden" name="days" value="30" />
              <SubmitButton variant="secondary">
                <RefreshCw aria-hidden="true" /> Sync last 30 days
              </SubmitButton>
            </form>
          )}
          <LinkButton href={`/api/admin/export?${exportQs}`} external>
            <Download aria-hidden="true" /> Export CSV
          </LinkButton>
        </>
      }
    />
  );
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Donations are recorded in Supabase from Paystack.</Notice></>;

  const page = pageNumber(sp.page);
  const sortKey = (sp.sort && sp.sort in SORTS ? sp.sort : "date") as keyof typeof SORTS;
  const dir = sp.dir === "asc" ? "asc" : "desc";
  const db = createSupabaseAdmin();

  const filtered = <T,>(q: T) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let x = q as any;
    if (sp.status) x = x.eq("status", sp.status);
    if (sp.campaign) x = sp.campaign === "general" ? x.or("campaign.is.null,campaign.eq.general") : x.eq("campaign", sp.campaign);
    if (sp.channel) x = x.eq("channel", sp.channel);
    if (sp.type) x = x.eq("type", sp.type);
    if (sp.currency) x = x.eq("currency", sp.currency);
    if (sp.from) x = x.gte("created_at", new Date(`${sp.from}T00:00:00+03:00`).toISOString());
    if (sp.to) x = x.lte("created_at", new Date(`${sp.to}T23:59:59.999+03:00`).toISOString());
    if (sp.q) {
      const s = sp.q.trim().replace(/[%,()]/g, " ");
      x = x.or(`email.ilike.%${s}%,reference.ilike.%${s}%,donor_name.ilike.%${s}%`);
    }
    return x as T;
  };

  const [{ data, count, error }, campaigns] = await Promise.all([
    filtered(db.from("donations").select("id, reference, email, donor_name, anonymous, amount, currency, fees, refunded_amount, status, type, channel, campaign, campaign_label, created_at, paid_at", { count: "exact" }))
      .order(SORTS[sortKey], { ascending: dir === "asc" })
      .range((page - 1) * PAGE, page * PAGE - 1),
    db.from("projects").select("slug, title").order("title"),
  ]);
  if (error) return <>{header}<Notice tone="red" title="Couldn’t load donations">{error.message}. Run migration 0002 if the table is missing.</Notice></>;

  const rows = data ?? [];
  const params = { q: sp.q, status: sp.status, campaign: sp.campaign, channel: sp.channel, type: sp.type, currency: sp.currency, from: sp.from, to: sp.to, sort: sp.sort, dir: sp.dir };
  const pageTotal = rows.filter((r) => r.status === "successful" || r.status === "refunded").reduce((m, r) => m.set(r.currency, (m.get(r.currency) ?? 0) + Number(r.amount) - Number(r.refunded_amount)), new Map<string, number>());

  return (
    <>
      {header}
      <Panel padded={false}>
        <div className="border-b border-stone-200 px-4 py-3 sm:px-5">
          <FilterBar>
            <input name="q" defaultValue={sp.q} placeholder="Email, name or reference" aria-label="Search" className={cn(filterInput, "w-56")} />
            <select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className={filterInput}>
              <option value="">All statuses</option>
              {["successful", "pending", "failed", "cancelled", "refunded"].map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <select name="campaign" defaultValue={sp.campaign ?? ""} aria-label="Campaign" className={cn(filterInput, "max-w-48")}>
              <option value="">All designations</option>
              <option value="general">General fund</option>
              {(campaigns.data ?? []).map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
            <select name="type" defaultValue={sp.type ?? ""} aria-label="Type" className={filterInput}>
              <option value="">One-time & monthly</option>
              <option value="one_time">One-time</option>
              <option value="monthly">Monthly</option>
            </select>
            <select name="channel" defaultValue={sp.channel ?? ""} aria-label="Payment method" className={filterInput}>
              <option value="">All methods</option>
              {["card", "mobile_money", "bank", "bank_transfer", "apple_pay"].map((c) => (
                <option key={c} value={c}>
                  {channelLabel(c)}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1 text-xs text-stone-500">
              From <input type="date" name="from" defaultValue={sp.from} className={filterInput} />
            </label>
            <label className="flex items-center gap-1 text-xs text-stone-500">
              To <input type="date" name="to" defaultValue={sp.to} className={filterInput} />
            </label>
            {Object.values(params).some(Boolean) && (
              <Link href="/admin/donations" className="h-9 px-2 text-sm leading-9 text-stone-500 hover:text-stone-900">
                Clear
              </Link>
            )}
          </FilterBar>
        </div>
        {rows.length ? (
          <div className="px-4 sm:px-5">
            <Table>
              <thead>
                <tr>
                  <Th sort="date" current={sortKey} dir={dir} params={params}>Date</Th>
                  <Th sort="donor" current={sortKey} dir={dir} params={params}>Donor</Th>
                  <Th sort="amount" current={sortKey} dir={dir} params={params} className="text-right">Amount</Th>
                  <Th>Designation</Th>
                  <Th>Method</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <Td className="whitespace-nowrap text-stone-500">
                      <Link href={`/admin/donations/view?id=${r.id}`} className="hover:text-stone-900 hover:underline">
                        {formatDateTime(r.paid_at ?? r.created_at)}
                      </Link>
                    </Td>
                    <Td className="max-w-[16rem]">
                      <Link href={`/admin/donations/view?id=${r.id}`} className="block truncate font-medium text-stone-900 hover:underline">
                        {r.donor_name || r.email}
                      </Link>
                      <span className="block truncate text-xs text-stone-500">
                        {r.email}
                        {r.anonymous && " · anonymous"}
                      </span>
                    </Td>
                    <Td className="text-right whitespace-nowrap tabular-nums">
                      <span className="font-medium text-stone-900">{money(Number(r.amount), r.currency)}</span>
                      {Number(r.refunded_amount) > 0 && <span className="block text-xs text-red-700">−{money(Number(r.refunded_amount), r.currency)} refunded</span>}
                      {r.type === "monthly" && <span className="block text-xs text-stone-500">monthly</span>}
                    </Td>
                    <Td className="max-w-[12rem] truncate text-stone-600">{r.campaign_label || (r.campaign && r.campaign !== "general" ? r.campaign : "General fund")}</Td>
                    <Td className="text-stone-600">{r.channel ? channelLabel(r.channel) : "—"}</Td>
                    <Td>
                      <StatusBadge status={r.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <p className="pt-4 text-xs text-stone-500">
                Net on this page: {[...pageTotal].map(([c, v]) => money(v, c)).join(" + ") || "—"}
              </p>
              <Pagination page={page} pageSize={PAGE} total={count ?? 0} params={params} />
            </div>
          </div>
        ) : (
          <EmptyState title="No donations found" body={Object.values(params).some(Boolean) ? "Try different filters." : "Donations appear here as soon as Paystack confirms them (webhook), or after a sync."} />
        )}
      </Panel>
    </>
  );
}
