import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { emailConfigured } from "@/lib/email";
import { SEGMENTS, segmentRecipients } from "@/lib/admin/segments";
import { daysAgoIso, formatDateTime } from "@/lib/dates";
import { AdminPageHeader, Kpi, LinkButton, Notice, Pagination, Panel, StatusBadge, Table, Td, Th, filterInput, flatParams, pageNumber } from "@/components/admin/ui";
import { FilterBar } from "@/components/admin/controls";
import { Composer, type TemplateOption } from "./composer";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Communication centre" };
const PAGE = 50;

export default async function Communications({ searchParams }: PageProps<"/admin/communications">) {
  const staff = await requireStaff("comms.send", "/admin/communications");
  const sp = flatParams(await searchParams);
  const header = (
    <AdminPageHeader
      title="Communication centre"
      description="Email donors, subscribers, volunteers and event guests — only people who agreed to hear from you."
      actions={
        <>
          {can(staff.role, "comms.templates") && <LinkButton href="/admin/email_templates">Templates</LinkButton>}
          {can(staff.role, "comms.templates") && <LinkButton href="/admin/communications/automations">Automated emails</LinkButton>}
          <LinkButton href="/api/admin/export?type=subscribers" external>
            <Download aria-hidden="true" /> Subscribers CSV
          </LinkButton>
        </>
      }
    />
  );
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Recipient lists and the email history are stored in Supabase.</Notice></>;

  const db = createSupabaseAdmin();
  const [{ data: events }, { data: tpl }] = await Promise.all([
    db.from("entries").select("id, title, data").eq("collection", "events").in("status", ["published", "scheduled"]).order("published_at", { ascending: false }).limit(20),
    db.from("entries").select("id, title, data").eq("collection", "email_templates").neq("status", "archived").order("title"),
  ]);
  const segDefs = [
    ...SEGMENTS.map((s) => ({ key: s.key, label: s.label, description: s.description, marketing: s.category === "marketing" })),
    ...(events ?? []).map((e) => ({ key: `event:${e.id}`, label: `Registered for “${e.title}”`, description: "Practical information for people attending.", marketing: false })),
  ];
  const counts = await Promise.all(segDefs.map((s) => segmentRecipients(s.key).then((r) => r.length)));
  const segments = segDefs.map((s, i) => ({ ...s, count: counts[i] }));
  const templates: TemplateOption[] = (tpl ?? []).map((t) => {
    const d = (t.data ?? {}) as Record<string, unknown>;
    return {
      id: t.id,
      title: t.title,
      subject: String(d.subject ?? ""),
      preheader: String(d.preheader ?? ""),
      heading: String(d.heading ?? ""),
      body: String(d.body ?? ""),
      cta: (d.cta as { label: string; href: string } | null) ?? null,
    };
  });

  const page = pageNumber(sp.page);
  let hq = db.from("email_log").select("id, to_email, subject, category, template, status, error, created_at", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.category) hq = hq.eq("category", sp.category);
  if (sp.status) hq = hq.eq("status", sp.status);
  if (sp.q) hq = hq.or(`to_email.ilike.%${sp.q.replace(/[%,()]/g, " ")}%,subject.ilike.%${sp.q.replace(/[%,()]/g, " ")}%`);
  const since = daysAgoIso(30);
  const [{ data: log, count }, sent30, failed30] = await Promise.all([
    hq,
    db.from("email_log").select("id", { count: "exact", head: true }).eq("status", "sent").gte("created_at", since).then((r) => r.count ?? 0),
    db.from("email_log").select("id", { count: "exact", head: true }).eq("status", "failed").gte("created_at", since).then((r) => r.count ?? 0),
  ]);

  return (
    <>
      {header}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="Emails sent (30 days)" value={sent30.toLocaleString()} tone="green" />
        <Kpi label="Failed (30 days)" value={failed30.toLocaleString()} tone={failed30 ? "red" : "neutral"} href="/admin/communications?status=failed" />
        <Kpi label="Newsletter subscribers" value={(segments.find((s) => s.key === "newsletter")?.count ?? 0).toLocaleString()} />
      </div>
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="New message">
          <Composer segments={segments} templates={templates} emailReady={emailConfigured()} />
        </Panel>
        <Panel
          title="History"
          padded={false}
          actions={
            <FilterBar>
              <input name="q" defaultValue={sp.q} placeholder="Recipient or subject" aria-label="Search" className={cn(filterInput, "w-44")} />
              <select name="category" defaultValue={sp.category ?? ""} aria-label="Category" className={filterInput}>
                <option value="">All types</option>
                {["transactional", "account", "marketing", "admin", "volunteer", "event"].map((c) => (
                  <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>
                ))}
              </select>
              <select name="status" defaultValue={sp.status ?? ""} aria-label="Status" className={filterInput}>
                <option value="">Any result</option>
                <option value="sent">Sent</option>
                <option value="failed">Failed</option>
                <option value="skipped">Skipped</option>
              </select>
            </FilterBar>
          }
        >
          <div className="px-4 sm:px-5">
            <Table>
              <thead>
                <tr>
                  <Th>When</Th>
                  <Th>To</Th>
                  <Th>Subject</Th>
                  <Th>Result</Th>
                </tr>
              </thead>
              <tbody>
                {(log ?? []).map((m) => (
                  <tr key={m.id}>
                    <Td className="whitespace-nowrap text-xs text-stone-500">{formatDateTime(m.created_at)}</Td>
                    <Td className="max-w-[12rem] truncate">{m.to_email}</Td>
                    <Td className="max-w-[16rem]">
                      <span className="block truncate">{m.subject}</span>
                      <span className="text-xs text-stone-500">{m.category}{m.template ? ` · ${m.template}` : ""}</span>
                    </Td>
                    <Td><span title={m.error ?? undefined}><StatusBadge status={m.status} /></span></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {!log?.length && <p className="py-6 text-center text-sm text-stone-500">No emails logged yet.</p>}
            <div className="pb-4"><Pagination page={page} pageSize={PAGE} total={count ?? 0} params={{ q: sp.q, category: sp.category, status: sp.status }} /></div>
          </div>
        </Panel>
      </div>
    </>
  );
}
