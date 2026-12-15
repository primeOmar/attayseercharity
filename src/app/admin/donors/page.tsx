import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { money } from "@/lib/admin/campaign-stats";
import { daysAgoIso, formatShortDate } from "@/lib/dates";
import { AdminPageHeader, Badge, EmptyState, LinkButton, Notice, Pagination, Panel, StatusBadge, Table, Td, Th, filterInput, flatParams, pageNumber } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/controls";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Donors" };

const PAGE = 50;
const SORTS = { last: "last_gift_at", total: "total_kes", gifts: "gifts", name: "full_name", joined: "registered_at" } as const;

export default async function Donors({ searchParams }: PageProps<"/admin/donors">) {
  const staff = await requireStaff("donors.view", "/admin/donors");
  const sp = flatParams(await searchParams);
  const header = (
    <AdminPageHeader
      title="Donors"
      description="Everyone who has given or created an account. Totals come from verified donations."
      actions={
        can(staff.role, "donors.export") ? (
          <LinkButton href="/api/admin/export?type=donors" external>
            <Download aria-hidden="true" /> Export CSV
          </LinkButton>
        ) : undefined
      }
    />
  );
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Donor records are stored in Supabase.</Notice></>;

  const page = pageNumber(sp.page);
  const sortKey = (sp.sort && sp.sort in SORTS ? sp.sort : "last") as keyof typeof SORTS;
  const dir = sp.dir === "asc" ? "asc" : "desc";
  let q = createSupabaseAdmin()
    .from("donor_overview")
    .select("*", { count: "exact" })
    .order(SORTS[sortKey], { ascending: dir === "asc", nullsFirst: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.q) {
    const s = sp.q.trim().replace(/[%,()]/g, " ");
    q = q.or(`email.ilike.%${s}%,full_name.ilike.%${s}%,phone.ilike.%${s}%`);
  }
  if (sp.segment === "givers") q = q.gt("gifts", 0);
  if (sp.segment === "monthly") q = q.eq("has_monthly", true);
  if (sp.segment === "registered") q = q.not("profile_id", "is", null);
  if (sp.segment === "lapsed") q = q.lt("last_gift_at", daysAgoIso(365));
  if (sp.segment === "opted_in") q = q.eq("notify_projects", true);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.category) q = q.eq("category", sp.category);
  if (sp.tag) q = q.contains("tags", [sp.tag]);
  const { data, count, error } = await q;
  if (error) return <>{header}<Notice tone="red" title="Couldn’t load donors">{error.message}. Run migration 0002 if the view is missing.</Notice></>;
  const rows = data ?? [];
  const params = { q: sp.q, segment: sp.segment, status: sp.status, category: sp.category, tag: sp.tag, sort: sp.sort, dir: sp.dir };

  return (
    <>
      {header}
      <Panel padded={false}>
        <div className="border-b border-stone-200 px-4 py-3 sm:px-5">
          <FilterBar>
            <input name="q" defaultValue={sp.q} placeholder="Name, email or phone" aria-label="Search" className={cn(filterInput, "w-56")} />
            <select name="segment" defaultValue={sp.segment ?? ""} aria-label="Segment" className={filterInput}>
              <option value="">Everyone</option>
              <option value="givers">Has given</option>
              <option value="monthly">Monthly donors</option>
              <option value="registered">Has an account</option>
              <option value="lapsed">No gift in 12 months</option>
              <option value="opted_in">Opted in to project news</option>
            </select>
            <select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className={filterInput}>
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="deactivated">Deactivated</option>
            </select>
            <input name="category" defaultValue={sp.category} placeholder="Category" aria-label="Category" className={cn(filterInput, "w-32")} />
            <input name="tag" defaultValue={sp.tag} placeholder="Tag" aria-label="Tag" className={cn(filterInput, "w-28")} />
          </FilterBar>
        </div>
        {rows.length ? (
          <div className="px-4 sm:px-5">
            <Table>
              <thead>
                <tr>
                  <Th sort="name" current={sortKey} dir={dir} params={params}>Donor</Th>
                  <Th sort="gifts" current={sortKey} dir={dir} params={params}>Gifts</Th>
                  <Th sort="total" current={sortKey} dir={dir} params={params} className="text-right">Total given</Th>
                  <Th sort="last" current={sortKey} dir={dir} params={params}>Last gift</Th>
                  <Th>Segments</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.email} className="hover:bg-stone-50">
                    <Td className="max-w-[18rem]">
                      <Link href={`/admin/donors/view?email=${encodeURIComponent(r.email)}`} className="block truncate font-medium text-stone-900 hover:underline">
                        {r.full_name || r.email}
                      </Link>
                      <span className="block truncate text-xs text-stone-500">{r.email}</span>
                    </Td>
                    <Td className="tabular-nums">{r.gifts}</Td>
                    <Td className="text-right whitespace-nowrap tabular-nums">
                      {Number(r.total_kes) > 0 || !Number(r.total_usd) ? money(Number(r.total_kes), "KES") : null}
                      {Number(r.total_usd) > 0 && <span className="block text-xs text-stone-500">{money(Number(r.total_usd), "USD")}</span>}
                    </Td>
                    <Td className="whitespace-nowrap text-stone-500">{r.last_gift_at ? formatShortDate(r.last_gift_at) : "—"}</Td>
                    <Td>
                      <span className="flex flex-wrap gap-1">
                        {r.has_monthly && <Badge tone="green">Monthly</Badge>}
                        {r.profile_id && <Badge>Account</Badge>}
                        {r.category && <Badge tone="gold">{r.category}</Badge>}
                        {(r.tags as string[]).slice(0, 3).map((t) => (
                          <Badge key={t} tone="blue">{t}</Badge>
                        ))}
                      </span>
                    </Td>
                    <Td>
                      <StatusBadge status={r.status} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="pb-4">
              <Pagination page={page} pageSize={PAGE} total={count ?? 0} params={params} />
            </div>
          </div>
        ) : (
          <EmptyState title="No donors found" body={Object.values(params).some(Boolean) ? "Try other filters." : "Donors appear once someone gives or creates an account."} />
        )}
      </Panel>
    </>
  );
}
