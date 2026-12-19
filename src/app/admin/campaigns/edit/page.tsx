import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Languages } from "lucide-react";
import { campaignTranslationKey } from "@/lib/content/translate";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { images } from "@/content/images";
import type { ProjectRow } from "@/lib/campaigns";
import { SEO_FIELDS } from "@/lib/content/collections";
import { CAMPAIGN_FIELDS } from "@/lib/content/campaign-fields";
import { emptyDoc, type Doc } from "@/lib/content/fields";
import { money, onlineTotals } from "@/lib/admin/campaign-stats";
import { formatDateTime } from "@/lib/dates";
import { AdminPageHeader, DetailList, LinkButton, Notice, Panel, StatusBadge, filterInput } from "@/components/admin/ui";
import { ConfirmAction, SubmitButton } from "@/components/admin/controls";
import { CampaignEditor, type CampaignDraft } from "../campaign-editor";
import { announceCampaign, deleteCampaign, deleteCampaignUpdate, postCampaignUpdate, setCampaignStatus } from "../actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Edit campaign" };

export default async function EditCampaign({ searchParams }: PageProps<"/admin/campaigns/edit">) {
  const staff = await requireStaff("campaigns.manage", "/admin/campaigns");
  const id = String((await searchParams).id ?? "") || null;
  const crumbs = [{ href: "/admin/campaigns", label: "Campaigns" }];
  if (!supabaseConfigured()) return <><AdminPageHeader title="Campaign" breadcrumb={crumbs} /><Notice title="Database not connected">Campaigns are stored in Supabase.</Notice></>;

  const db = createSupabaseAdmin();
  type Row = ProjectRow & { updated_at: string };
  let row: Row | null = null;
  if (id) {
    const { data } = await db.from("projects").select("*").eq("id", id).maybeSingle();
    if (!data) notFound();
    row = data as Row;
  }

  const library = row ? (images as Record<string, { src: string; alt: string; width: number; height: number }>)[row.image_key] : null;
  const initial: CampaignDraft = row
    ? {
        title: row.title,
        slug: row.slug,
        status: row.status,
        featured: row.featured,
        seo: (row.seo as Doc) ?? {},
        data: {
          ...emptyDoc(CAMPAIGN_FIELDS),
          summary: row.summary,
          body: row.body && !row.body.includes("<") ? row.body.split(/\n{2,}/).map((p) => `<p>${p.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</p>`).join("") : (row.body ?? ""),
          image: row.image_url ? { src: row.image_url, alt: row.title, width: 1600, height: 1000 } : library ?? null,
          gallery: row.gallery ?? [],
          cause_slug: row.cause_slug,
          category: row.category ?? "",
          beneficiary: row.beneficiary ?? "",
          goal: row.goal,
          currency: row.currency,
          raised: row.raised,
          start_date: row.start_date,
          end_date: row.end_date,
          when_label: row.when_label ?? "",
          cta_label: row.cta_label ?? "",
        },
      }
    : { title: "", slug: "", status: "draft", featured: false, seo: {}, data: { ...emptyDoc(CAMPAIGN_FIELDS), currency: "KES" } };

  return (
    <>
      <AdminPageHeader
        title={row ? row.title : "New campaign"}
        description={row ? `Last updated ${formatDateTime(row.updated_at)}` : "Start as a draft; it appears on the website once it’s upcoming or active."}
        breadcrumb={crumbs}
        actions={
          row ? (
            <>
              <LinkButton href={`/admin/website/translate?key=${encodeURIComponent(campaignTranslationKey(row.id, "ar"))}`}>
                <Languages aria-hidden="true" /> Arabic version
              </LinkButton>
              {!["draft", "archived"].includes(row.status) && (
                <LinkButton href={`/campaigns/${row.slug}`} external>
                  <ExternalLink aria-hidden="true" /> View on site
                </LinkButton>
              )}
            </>
          ) : undefined
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <CampaignEditor key={row?.updated_at ?? "new"} id={id} initial={initial} seoFields={SEO_FIELDS} />
        {row && <Sidebar row={row} canSeeMoney={can(staff.role, "donations.view")} canAnnounce={can(staff.role, "comms.send")} />}
      </div>
    </>
  );
}

async function Sidebar({ row, canSeeMoney, canAnnounce }: { row: ProjectRow & { updated_at: string }; canSeeMoney: boolean; canAnnounce: boolean }) {
  const db = createSupabaseAdmin();
  const [totals, { data: updates }, { data: recent }] = await Promise.all([
    onlineTotals(),
    db.from("campaign_updates").select("*").eq("project_id", row.id).order("created_at", { ascending: false }).limit(20),
    canSeeMoney
      ? db.from("donations").select("id, donor_name, anonymous, amount, currency, status, paid_at, created_at").eq("campaign", row.slug).order("created_at", { ascending: false }).limit(8)
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const t = totals.get(`${row.slug}|${row.currency}`);
  const offline = Number(row.raised ?? 0);
  const raised = offline + (t?.raised ?? 0);
  const pct = row.goal ? Math.round((raised / Number(row.goal)) * 100) : null;

  return (
    <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
      <Panel title="Fundraising">
        <p className="text-2xl font-semibold tabular-nums text-stone-900">{money(raised, row.currency)}</p>
        {row.goal ? (
          <>
            <p className="text-sm text-stone-500">
              of {money(Number(row.goal), row.currency)} · {pct}%
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-100">
              <div className="h-full rounded-full bg-green-700" style={{ width: `${Math.min(100, pct ?? 0)}%` }} />
            </div>
          </>
        ) : (
          <p className="text-sm text-stone-500">No target set</p>
        )}
        <div className="mt-3">
          <DetailList
            items={[
              { label: "Verified online", value: `${money(t?.raised ?? 0, row.currency)} · ${t?.gifts ?? 0} gifts` },
              { label: "Offline recorded", value: money(offline, row.currency) },
              { label: "Donors", value: t?.donors ?? 0 },
            ]}
          />
        </div>
        {canSeeMoney && (
          <div className="mt-3 flex flex-wrap gap-2">
            <LinkButton size="sm" href={`/admin/donations?campaign=${row.slug}`}>All donations</LinkButton>
            <LinkButton size="sm" href={`/admin/reports?campaign=${row.slug}`}>Campaign report</LinkButton>
          </div>
        )}
      </Panel>

      {canSeeMoney && (
        <Panel title="Recent gifts" padded={false}>
          {recent?.length ? (
            <ul className="divide-y divide-stone-100 text-sm">
              {recent.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <Link href={`/admin/donations/view?id=${d.id}`} className="min-w-0 truncate text-stone-800 hover:underline">
                    {d.anonymous ? "Anonymous" : d.donor_name || "Donor"}
                  </Link>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums">
                    {money(Number(d.amount), d.currency)} <StatusBadge status={d.status} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-stone-500">No online gifts yet.</p>
          )}
        </Panel>
      )}

      <Panel title="Status">
        <p className="mb-3 text-sm">
          Currently <StatusBadge status={row.status} />
        </p>
        <div className="flex flex-wrap gap-2">
          {(["active", "paused", "completed", "archived"] as const)
            .filter((s) => s !== row.status)
            .map((s) => (
              <form key={s} action={setCampaignStatus}>
                <input type="hidden" name="id" value={row.id} />
                <input type="hidden" name="status" value={s} />
                <SubmitButton size="sm" variant="secondary">
                  {{ active: "Activate", paused: "Pause", completed: "Mark completed", archived: "Archive" }[s]}
                </SubmitButton>
              </form>
            ))}
        </div>
        {canAnnounce && ["active", "upcoming"].includes(row.status) && (
          <div className="mt-4 border-t border-stone-100 pt-4">
            <ConfirmAction
              action={announceCampaign}
              fields={{ id: row.id }}
              label={row.notified_at ? "Announce again (new recipients only)" : "Email donors about this campaign"}
              variant="secondary"
              confirmVariant="brand"
              size="sm"
              title="Announce this campaign?"
              body="Emails every donor who opted in to project news. Each person is only ever emailed once about a campaign."
              confirmLabel="Send announcement"
            />
            {row.notified_at && <p className="mt-1 text-xs text-stone-500">Announced {formatDateTime(row.notified_at)}</p>}
          </div>
        )}
      </Panel>

      <Panel title="Progress updates" description="Shown on the campaign page, newest first.">
        <form action={postCampaignUpdate} className="space-y-2">
          <input type="hidden" name="id" value={row.id} />
          <input name="title" required minLength={3} maxLength={160} placeholder="Title, e.g. “Borehole drilling started”" aria-label="Update title" className={cn(filterInput, "w-full")} />
          <textarea name="body" required maxLength={8000} rows={4} placeholder="What happened? Leave a blank line between paragraphs." aria-label="Update text" className={cn(filterInput, "h-auto w-full py-2")} />
          <label className="flex items-start gap-2 text-xs text-stone-600">
            <input type="checkbox" name="notify" className="mt-0.5 accent-green-700" />
            Also email donors of this campaign who opted in to project news
          </label>
          <SubmitButton size="sm">Post update</SubmitButton>
        </form>
        {updates?.length ? (
          <ul className="mt-4 space-y-3 border-t border-stone-100 pt-4">
            {updates.map((u) => (
              <li key={u.id} className="text-sm">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium text-stone-900">{u.title}</p>
                  <form action={deleteCampaignUpdate}>
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="update" value={u.id} />
                    <button className="text-xs text-red-700 hover:underline" aria-label={`Delete update ${u.title}`}>
                      Delete
                    </button>
                  </form>
                </div>
                <p className="text-xs text-stone-500">{formatDateTime(u.created_at)}</p>
                <p className="mt-1 line-clamp-3 text-stone-600">{u.body}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>

      <Panel title="Danger zone">
        <ConfirmAction
          action={deleteCampaign}
          fields={{ id: row.id }}
          label="Delete campaign"
          size="sm"
          title={`Delete “${row.title}”?`}
          body="Only possible when no donations reference it. Otherwise archive it to keep the financial history."
          confirmLabel="Delete"
          requireText={row.slug}
        />
      </Panel>
    </aside>
  );
}
