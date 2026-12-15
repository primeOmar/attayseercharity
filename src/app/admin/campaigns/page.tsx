import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { CAMPAIGN_STATUSES, type ProjectRow } from "@/lib/campaigns";
import { money, onlineTotals } from "@/lib/admin/campaign-stats";
import { formatShortDate } from "@/lib/dates";
import { AdminPageHeader, Badge, EmptyState, LinkButton, Notice, Panel, StatusBadge, Table, Td, Th, filterInput, flatParams } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/controls";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Campaigns" };

export default async function CampaignsAdmin({ searchParams }: PageProps<"/admin/campaigns">) {
  await requireStaff("campaigns.manage", "/admin/campaigns");
  const sp = flatParams(await searchParams);
  const header = (
    <AdminPageHeader
      title="Campaigns"
      description="Fundraising initiatives. Raised amounts combine verified online gifts (from the payment provider) with offline gifts recorded by your team."
      actions={
        <>
          <LinkButton href="/api/admin/export?type=donations" external>
            <Download aria-hidden="true" /> Export donations
          </LinkButton>
          <LinkButton href="/admin/campaigns/edit" variant="primary">
            <Plus aria-hidden="true" /> New campaign
          </LinkButton>
        </>
      }
    />
  );
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Campaigns are stored in Supabase.</Notice></>;

  const status = sp.status ?? "";
  const q = (sp.q ?? "").trim();
  let query = createSupabaseAdmin().from("projects").select("*").order("updated_at", { ascending: false }).limit(500);
  if (status) query = query.eq("status", status);
  else query = query.neq("status", "archived");
  if (q) query = query.ilike("title", `%${q.replace(/[%,()]/g, " ")}%`);
  const [{ data, error }, totals] = await Promise.all([query, onlineTotals()]);
  if (error) return <>{header}<Notice tone="red" title="Couldn’t load campaigns">{error.message}</Notice></>;
  const rows = (data ?? []) as (ProjectRow & { updated_at: string })[];

  return (
    <>
      {header}
      <Panel
        padded={false}
        title={`${rows.length} campaign${rows.length === 1 ? "" : "s"}`}
        actions={
          <FilterBar>
            <input name="q" defaultValue={q} placeholder="Search…" aria-label="Search campaigns" className={cn(filterInput, "w-44")} />
            <select name="status" defaultValue={status} aria-label="Status" className={filterInput}>
              <option value="">All except archived</option>
              {CAMPAIGN_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          </FilterBar>
        }
      >
        {rows.length ? (
          <div className="px-4 sm:px-5">
            <Table>
              <thead>
                <tr>
                  <Th>Campaign</Th>
                  <Th>Status</Th>
                  <Th>Raised</Th>
                  <Th>Progress</Th>
                  <Th>Donors</Th>
                  <Th>Dates</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const t = totals.get(`${r.slug}|${r.currency}`);
                  const raised = Number(r.raised ?? 0) + (t?.raised ?? 0);
                  const pct = r.goal ? Math.min(100, Math.round((raised / Number(r.goal)) * 100)) : null;
                  return (
                    <tr key={r.id} className="hover:bg-stone-50">
                      <Td className="max-w-[20rem]">
                        <Link href={`/admin/campaigns/edit?id=${r.id}`} className="font-medium text-stone-900 hover:underline">
                          {r.title}
                        </Link>
                        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                          /campaigns/{r.slug} {r.featured && <Badge tone="gold">Featured</Badge>}
                        </span>
                      </Td>
                      <Td>
                        <StatusBadge status={r.status} />
                      </Td>
                      <Td className="whitespace-nowrap tabular-nums">
                        {money(raised, r.currency)}
                        {r.goal ? <span className="block text-xs text-stone-500">of {money(Number(r.goal), r.currency)}</span> : null}
                      </Td>
                      <Td className="w-40">
                        {pct !== null ? (
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% of target`}>
                              <div className="h-full rounded-full bg-green-700" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="w-9 text-right text-xs tabular-nums text-stone-600">{pct}%</span>
                          </div>
                        ) : (
                          <span className="text-xs text-stone-400">No target</span>
                        )}
                      </Td>
                      <Td className="tabular-nums">{t?.donors ?? 0}</Td>
                      <Td className="whitespace-nowrap text-xs text-stone-500">
                        {r.start_date ? formatShortDate(r.start_date) : "—"} → {r.end_date ? formatShortDate(r.end_date) : "open"}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        ) : (
          <EmptyState
            title={q || status ? "No campaigns match" : "No campaigns yet"}
            body={q || status ? undefined : "The website currently shows its built-in sample initiatives. Create a campaign to replace them with real ones."}
            action={<LinkButton href="/admin/campaigns/edit" variant="primary"><Plus aria-hidden="true" /> New campaign</LinkButton>}
          />
        )}
      </Panel>
    </>
  );
}
