import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { kesFormat, loadDonations, summarize } from "@/lib/admin/analytics";
import { getCampaigns } from "@/lib/campaigns";
import { AdminPageHeader, Badge, EmptyState, Kpi, LinkButton, Notice, Panel, StatusBadge } from "@/components/admin/ui";
import { BarChart, BarList, DonutChart } from "@/components/admin/charts";
import { formatDateTime } from "@/lib/dates";
import { paystackConfigured, paystackTestMode } from "@/lib/paystack";
import { emailConfigured } from "@/lib/email";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminOverview({ searchParams }: PageProps<"/admin">) {
  const staff = await requireStaff("dashboard.view");
  const sp = await searchParams;
  const db = createSupabaseAdmin();

  // Is the database set up? (Tables come from supabase/migrations.)
  const probe = await db.from("donations").select("id", { count: "exact", head: true });
  const migrated = !probe.error;

  const seeFinance = can(staff.role, "donations.view");
  const rows = seeFinance && migrated ? await loadDonations() : [];
  const s = await summarize(rows);
  const campaignNames = new Map((await getCampaigns()).map((c) => [c.slug, c.title]));

  const count = async (q: PromiseLike<{ count: number | null }>) => (migrated ? ((await q).count ?? 0) : 0);
  const [volunteers, newVolunteers, activeCampaigns, activeProjects, registeredDonors] = await Promise.all([
    count(db.from("volunteer_applications").select("id", { count: "exact", head: true }).eq("status", "approved")),
    count(db.from("volunteer_applications").select("id", { count: "exact", head: true }).eq("status", "new")),
    count(db.from("projects").select("id", { count: "exact", head: true }).eq("status", "active")),
    count(db.from("entries").select("id", { count: "exact", head: true }).eq("collection", "projects").eq("status", "published").eq("data->>projectStatus", "ongoing")),
    count(db.from("profiles").select("id", { count: "exact", head: true })),
  ]);

  const feed = migrated ? await activity(staff.role) : null;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <>
      <AdminPageHeader
        title={`${greeting}, ${staff.name.split(" ")[0]}`}
        description="Live position of the foundation: giving, people and programmes."
        actions={
          seeFinance ? (
            <>
              <LinkButton href="/admin/reports">Reports</LinkButton>
              <LinkButton href="/admin/donations" variant="primary">
                All donations
              </LinkButton>
            </>
          ) : undefined
        }
      />

      <div className="mb-6 space-y-3">
        {sp.denied && <Notice tone="red">You don’t have permission to open that page. Ask a super administrator if you need access.</Notice>}
        {!migrated && (
          <Notice tone="red" title="Database not set up yet">
            Run <code>supabase/migrations/0001_donor_panel.sql</code> and <code>0002_admin_platform.sql</code> in Supabase → SQL Editor, then reload.
          </Notice>
        )}
        {!paystackConfigured() && <Notice title="Online donations are off">Add PAYSTACK_SECRET_KEY to the environment to accept gifts.</Notice>}
        {paystackConfigured() && paystackTestMode() && (
          <Notice tone="blue" title="Paystack is in test mode">
            Payments use test cards and no real money moves. Switch to live keys before launch.
          </Notice>
        )}
        {!emailConfigured() && <Notice title="Email is not configured">Sign-in codes, receipts and notifications are not being sent. Set SMTP_* or RESEND_API_KEY.</Notice>}
      </div>

      {seeFinance && (
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Total raised (net of refunds)" value={kesFormat(s.gross - s.refunds)} hint={`${s.giftCount.toLocaleString()} successful gifts`} tone="green" href="/admin/donations" />
          <Kpi label="This month" value={kesFormat(s.month)} tone="gold" href="/admin/reports?period=month" />
          <Kpi label="This year" value={kesFormat(s.year)} tone="gold" href="/admin/reports?period=year" />
          <Kpi label="Donors" value={s.donorCount.toLocaleString()} hint={`${s.newDonorsThisMonth} new this month · ${registeredDonors} with accounts`} href="/admin/donors" />
          <Kpi label="Active monthly donors" value={s.activeMonthlyDonors.toLocaleString()} hint="Charged in the last 40 days" href="/admin/donations?type=monthly" />
          <Kpi label="Pending payments" value={s.pending.toLocaleString()} tone={s.pending ? "gold" : "neutral"} href="/admin/donations?status=pending" />
          <Kpi label="Failed transactions" value={s.failed.toLocaleString()} tone={s.failed ? "red" : "neutral"} href="/admin/donations?status=failed" />
          <Kpi label="Provider fees" value={kesFormat(s.fees)} hint="Deducted by Paystack" />
        </div>
      )}
      <div className="mt-3 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Active campaigns" value={activeCampaigns} href="/admin/campaigns?status=active" />
        <Kpi label="Ongoing projects" value={activeProjects} href="/admin/projects" />
        <Kpi label="Approved volunteers" value={volunteers} href="/admin/volunteers?status=approved" />
        <Kpi label="New volunteer applications" value={newVolunteers} tone={newVolunteers ? "gold" : "neutral"} href="/admin/volunteers?status=new" />
      </div>

      {seeFinance && (
        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <Panel title="Donations — last 12 months" description="Net of refunds, KES" className="xl:col-span-2">
            {s.giftCount ? <BarChart data={s.last12} caption="Donations per month, last 12 months" format={kesFormat} /> : <EmptyState title="No donations yet" body="Gifts appear here as soon as Paystack confirms them." />}
          </Panel>
          <Panel title="By campaign">
            <BarList data={s.byCampaign.slice(0, 6).map((c) => ({ label: c.label === "general" ? "General fund" : (campaignNames.get(c.label) ?? c.label), value: c.value }))} format={kesFormat} />
          </Panel>
          <Panel title="Payment methods">
            <DonutChart data={s.byChannel} caption="Donations by payment method" format={kesFormat} />
          </Panel>
          <Panel title="Local vs international">
            <DonutChart data={s.localVsInternational} caption="Local versus international donations" format={kesFormat} />
          </Panel>
          <Panel title="Recurring vs one-time">
            <DonutChart data={s.recurringVsOneTime} caption="Recurring versus one-time donations" format={kesFormat} />
          </Panel>
        </div>
      )}

      {feed && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {feed.donations && (
            <Panel title="Latest donations" actions={<LinkButton href="/admin/donations" size="sm" variant="ghost">View all <ArrowRight aria-hidden="true" /></LinkButton>} padded={false}>
              <FeedList
                empty="No donations yet."
                items={feed.donations.map((d) => ({
                  href: `/admin/donations/view?id=${d.id}`,
                  title: d.donor_name || d.email,
                  meta: `${d.currency} ${Number(d.amount).toLocaleString()} · ${formatDateTime(d.paid_at ?? d.created_at)}`,
                  badge: <StatusBadge status={d.status} />,
                }))}
              />
            </Panel>
          )}
          {feed.donors && (
            <Panel title="Newly registered donors" actions={<LinkButton href="/admin/donors" size="sm" variant="ghost">View all <ArrowRight aria-hidden="true" /></LinkButton>} padded={false}>
              <FeedList
                empty="No donor accounts yet."
                items={feed.donors.map((p) => ({ href: `/admin/donors/view?email=${encodeURIComponent(p.email)}`, title: p.full_name || p.email, meta: formatDateTime(p.created_at) }))}
              />
            </Panel>
          )}
          {feed.volunteers && (
            <Panel title="Volunteer applications" actions={<LinkButton href="/admin/volunteers" size="sm" variant="ghost">View all <ArrowRight aria-hidden="true" /></LinkButton>} padded={false}>
              <FeedList
                empty="No applications yet."
                items={feed.volunteers.map((v) => ({ href: `/admin/volunteers/view?id=${v.id}`, title: v.full_name, meta: formatDateTime(v.created_at), badge: <StatusBadge status={v.status} /> }))}
              />
            </Panel>
          )}
          {feed.updates && (
            <Panel title="Campaign updates" padded={false}>
              <FeedList empty="No campaign updates posted yet." items={feed.updates.map((u) => ({ href: `/admin/campaigns/edit?id=${u.project_id}#updates`, title: u.title, meta: formatDateTime(u.created_at) }))} />
            </Panel>
          )}
          {feed.audit && (
            <Panel title="Recent admin activity" actions={<LinkButton href="/admin/audit" size="sm" variant="ghost">Audit log <ArrowRight aria-hidden="true" /></LinkButton>} padded={false} className="lg:col-span-2">
              <FeedList
                empty="Nothing yet."
                items={feed.audit.map((a) => ({
                  href: `/admin/audit?entity=${encodeURIComponent(a.entity)}`,
                  title: a.summary || a.action,
                  meta: `${a.actor_email ?? "system"} · ${formatDateTime(a.created_at)}`,
                  badge: <Badge>{a.action}</Badge>,
                }))}
              />
            </Panel>
          )}
        </div>
      )}
    </>
  );
}

function FeedList({ items, empty }: { items: { href: string; title: string; meta: string; badge?: React.ReactNode }[]; empty: string }) {
  if (!items.length) return <p className="px-5 py-8 text-center text-sm text-stone-500">{empty}</p>;
  return (
    <ul className="divide-y divide-stone-100">
      {items.map((i, n) => (
        <li key={`${i.href}-${n}`}>
          <Link href={i.href} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-stone-900">{i.title}</span>
              <span className="block truncate text-xs text-stone-500">{i.meta}</span>
            </span>
            {i.badge}
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function activity(role: Parameters<typeof can>[0]) {
  const db = createSupabaseAdmin();
  const pick = <T,>(ok: boolean, q: PromiseLike<{ data: T[] | null }>) => (ok ? q.then((r) => r.data ?? []) : Promise.resolve(null));
  const [donations, donors, volunteers, updates, audit] = await Promise.all([
    pick(can(role, "donations.view"), db.from("donations").select("id, email, donor_name, amount, currency, status, paid_at, created_at").order("created_at", { ascending: false }).limit(6)),
    pick(can(role, "donors.view"), db.from("profiles").select("email, full_name, created_at").order("created_at", { ascending: false }).limit(6)),
    pick(can(role, "volunteers.manage"), db.from("volunteer_applications").select("id, full_name, status, created_at").order("created_at", { ascending: false }).limit(6)),
    pick(can(role, "campaigns.manage"), db.from("campaign_updates").select("project_id, title, created_at").order("created_at", { ascending: false }).limit(5)),
    pick(can(role, "audit.view"), db.from("audit_log").select("action, entity, summary, actor_email, created_at").order("created_at", { ascending: false }).limit(8)),
  ]);
  return {
    donations: donations as { id: string; email: string; donor_name: string | null; amount: number; currency: string; status: string; paid_at: string | null; created_at: string }[] | null,
    donors: donors as { email: string; full_name: string | null; created_at: string }[] | null,
    volunteers: volunteers as { id: string; full_name: string; status: string; created_at: string }[] | null,
    updates: updates as { project_id: string; title: string; created_at: string }[] | null,
    audit: audit as { action: string; entity: string; summary: string | null; actor_email: string | null; created_at: string }[] | null,
  };
}
