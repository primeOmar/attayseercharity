import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { formatDateTime } from "@/lib/dates";
import { AdminPageHeader, EmptyState, LinkButton, Notice, Pagination, Panel, Table, Td, Th, filterInput, flatParams, pageNumber } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/controls";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Audit log" };
const PAGE = 50;

export default async function AuditLog({ searchParams }: PageProps<"/admin/audit">) {
  await requireStaff("audit.view", "/admin/audit");
  const sp = flatParams(await searchParams);
  const header = (
    <AdminPageHeader
      title="Audit log"
      description="Every change made in the dashboard: who, what, when and from where. Entries can’t be edited or deleted from here."
      actions={<LinkButton href="/api/admin/export?type=audit" external><Download aria-hidden="true" /> Export CSV</LinkButton>}
    />
  );
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">The audit log is stored in Supabase.</Notice></>;

  const page = pageNumber(sp.page);
  let q = createSupabaseAdmin().from("audit_log").select("id, actor_email, action, entity, entity_id, summary, ip, created_at, before, after", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.actor) q = q.ilike("actor_email", `%${sp.actor.replace(/[%,()]/g, " ")}%`);
  if (sp.area) q = q.like("action", `${sp.area}.%`);
  if (sp.q) q = q.ilike("summary", `%${sp.q.replace(/[%,()]/g, " ")}%`);
  if (sp.from) q = q.gte("created_at", new Date(`${sp.from}T00:00:00+03:00`).toISOString());
  if (sp.to) q = q.lte("created_at", new Date(`${sp.to}T23:59:59.999+03:00`).toISOString());
  const { data, count, error } = await q;
  if (error) return <>{header}<Notice tone="red" title="Couldn’t load the audit log">{error.message}</Notice></>;
  const params = { actor: sp.actor, area: sp.area, q: sp.q, from: sp.from, to: sp.to };
  const areas = ["content", "media", "campaign", "donation", "donor", "volunteer", "events", "comms", "users", "export", "programs", "projects", "news", "pages", "testimonials", "partners", "email_templates"];

  return (
    <>
      {header}
      <Panel padded={false}>
        <div className="border-b border-stone-200 px-4 py-3 sm:px-5">
          <FilterBar>
            <input name="q" defaultValue={sp.q} placeholder="Search descriptions" aria-label="Search" className={cn(filterInput, "w-52")} />
            <input name="actor" defaultValue={sp.actor} placeholder="Staff email" aria-label="Staff member" className={cn(filterInput, "w-44")} />
            <select name="area" defaultValue={sp.area ?? ""} aria-label="Area" className={filterInput}>
              <option value="">All areas</option>
              {areas.map((a) => <option key={a} value={a}>{a.replace(/_/g, " ")}</option>)}
            </select>
            <label className="flex items-center gap-1 text-xs text-stone-500">From <input type="date" name="from" defaultValue={sp.from} className={filterInput} /></label>
            <label className="flex items-center gap-1 text-xs text-stone-500">To <input type="date" name="to" defaultValue={sp.to} className={filterInput} /></label>
          </FilterBar>
        </div>
        {data?.length ? (
          <div className="px-4 sm:px-5">
            <Table>
              <thead><tr><Th>When</Th><Th>Who</Th><Th>What</Th><Th>Action</Th><Th>IP</Th></tr></thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a.id} className="align-top">
                    <Td className="whitespace-nowrap text-xs text-stone-500">{formatDateTime(a.created_at)}</Td>
                    <Td className="max-w-[12rem] truncate">{a.actor_email ?? "system"}</Td>
                    <Td className="max-w-[28rem]">
                      <span className="text-stone-800">{a.summary}</span>
                      {(a.before || a.after) && (
                        <details className="mt-1 text-xs">
                          <summary className="cursor-pointer text-stone-500">Details</summary>
                          <pre className="mt-1 max-h-60 overflow-auto rounded bg-stone-50 p-2 text-[0.7rem] whitespace-pre-wrap text-stone-700">
                            {JSON.stringify({ before: a.before, after: a.after }, null, 2).slice(0, 5000)}
                          </pre>
                        </details>
                      )}
                    </Td>
                    <Td className="font-mono text-xs text-stone-500">{a.action}</Td>
                    <Td className="font-mono text-xs text-stone-500">{a.ip ?? "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="pb-4"><Pagination page={page} pageSize={PAGE} total={count ?? 0} params={params} /></div>
          </div>
        ) : (
          <EmptyState title="No entries" body="Changes made in the dashboard are recorded here." />
        )}
      </Panel>
    </>
  );
}
