import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { formatShortDate } from "@/lib/dates";
import { AdminPageHeader, EmptyState, Kpi, LinkButton, Notice, Pagination, Panel, StatusBadge, Table, Td, Th, filterInput, flatParams, pageNumber } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/controls";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Volunteers" };
const PAGE = 50;

export default async function Volunteers({ searchParams }: PageProps<"/admin/volunteers">) {
  await requireStaff("volunteers.manage", "/admin/volunteers");
  const sp = flatParams(await searchParams);
  const header = (
    <AdminPageHeader
      title="Volunteers"
      description="Applications from the volunteer form on the website."
      actions={
        <LinkButton href={`/api/admin/export?type=volunteers${sp.status ? `&status=${sp.status}` : ""}`} external>
          <Download aria-hidden="true" /> Export CSV
        </LinkButton>
      }
    />
  );
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Applications are stored in Supabase.</Notice></>;

  const db = createSupabaseAdmin();
  const page = pageNumber(sp.page);
  let q = db.from("volunteer_applications").select("id, full_name, email, phone, location, interests, status, assigned_program, created_at", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.status) q = q.eq("status", sp.status);
  if (sp.q) {
    const s = sp.q.trim().replace(/[%,()]/g, " ");
    q = q.or(`full_name.ilike.%${s}%,email.ilike.%${s}%,location.ilike.%${s}%,skills.ilike.%${s}%`);
  }
  if (sp.interest) q = q.contains("interests", [sp.interest]);
  const [{ data, count, error }, counts] = await Promise.all([
    q,
    Promise.all(["new", "approved", "contacted"].map((s) => db.from("volunteer_applications").select("id", { count: "exact", head: true }).eq("status", s).then((r) => r.count ?? 0))),
  ]);
  if (error) return <>{header}<Notice tone="red" title="Couldn’t load applications">{error.message}</Notice></>;
  const rows = data ?? [];
  const params = { q: sp.q, status: sp.status, interest: sp.interest };

  return (
    <>
      {header}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="New applications" value={counts[0]} tone={counts[0] ? "gold" : "neutral"} href="/admin/volunteers?status=new" />
        <Kpi label="Contacted" value={counts[2]} href="/admin/volunteers?status=contacted" />
        <Kpi label="Active volunteers" value={counts[1]} tone="green" href="/admin/volunteers?status=approved" />
      </div>
      <Panel
        padded={false}
        actions={
          <FilterBar>
            <input name="q" defaultValue={sp.q} placeholder="Name, email, place, skill" aria-label="Search" className={cn(filterInput, "w-52")} />
            <select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className={filterInput}>
              <option value="">All statuses</option>
              {["new", "contacted", "approved", "rejected", "inactive"].map((s) => (
                <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
              ))}
            </select>
            <input name="interest" defaultValue={sp.interest} placeholder="Interest" aria-label="Interest" className={cn(filterInput, "w-32")} />
          </FilterBar>
        }
        title={`${count ?? 0} application${count === 1 ? "" : "s"}`}
      >
        {rows.length ? (
          <div className="px-4 sm:px-5">
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Location</Th>
                  <Th>Interests</Th>
                  <Th>Programme</Th>
                  <Th>Applied</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <Td>
                      <Link href={`/admin/volunteers/view?id=${r.id}`} className="font-medium text-stone-900 hover:underline">{r.full_name}</Link>
                      <span className="block text-xs text-stone-500">{r.email}</span>
                    </Td>
                    <Td className="text-stone-600">{r.location || "—"}</Td>
                    <Td className="max-w-[16rem] text-stone-600">{(r.interests as string[]).join(", ") || "—"}</Td>
                    <Td className="text-stone-600">{r.assigned_program || "—"}</Td>
                    <Td className="whitespace-nowrap text-stone-500">{formatShortDate(r.created_at)}</Td>
                    <Td><StatusBadge status={r.status} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="pb-4"><Pagination page={page} pageSize={PAGE} total={count ?? 0} params={params} /></div>
          </div>
        ) : (
          <EmptyState title="No applications" body={Object.values(params).some(Boolean) ? "Try other filters." : "Applications from /volunteer appear here."} />
        )}
      </Panel>
    </>
  );
}
