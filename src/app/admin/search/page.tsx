import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/admin/session";
import { can, type Permission } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { COLLECTIONS, type CollectionDef } from "@/lib/content/collections";
import { money } from "@/lib/admin/campaign-stats";
import { formatShortDate } from "@/lib/dates";
import { AdminPageHeader, EmptyState, Notice, Panel, StatusBadge } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Search" };

interface Hit {
  href: string;
  title: string;
  meta: string;
  status?: string;
}

export default async function Search({ searchParams }: PageProps<"/admin/search">) {
  const staff = await requireStaff("dashboard.view", "/admin/search");
  const raw = String((await searchParams).q ?? "").trim().slice(0, 100);
  const q = raw.replace(/[%,()*]/g, " ").trim();
  const header = <AdminPageHeader title={raw ? `Results for “${raw}”` : "Search"} description="Donors, donations, campaigns, content, volunteers and media you have access to." />;
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Search needs Supabase.</Notice></>;
  if (q.length < 2) return <>{header}<Panel><EmptyState title="Type at least two characters" body="Use the search box at the top of every page (shortcut: /)." /></Panel></>;

  const db = createSupabaseAdmin();
  const like = `%${q}%`;
  const groups: { label: string; perm: Permission; run: () => Promise<Hit[]> }[] = [
    {
      label: "Donors",
      perm: "donors.view",
      run: async () =>
        ((await db.from("donor_overview").select("email, full_name, gifts, status").or(`email.ilike.${like},full_name.ilike.${like},phone.ilike.${like}`).limit(8)).data ?? []).map((d) => ({
          href: `/admin/donors/view?email=${encodeURIComponent(d.email)}`,
          title: d.full_name || d.email,
          meta: `${d.email} · ${d.gifts} gift(s)`,
          status: d.status,
        })),
    },
    {
      label: "Donations",
      perm: "donations.view",
      run: async () =>
        ((await db.from("donations").select("id, reference, email, donor_name, amount, currency, status, created_at").or(`reference.ilike.${like},email.ilike.${like},donor_name.ilike.${like}`).order("created_at", { ascending: false }).limit(8)).data ?? []).map((d) => ({
          href: `/admin/donations/view?id=${d.id}`,
          title: `${money(Number(d.amount), d.currency)} · ${d.donor_name || d.email}`,
          meta: `${d.reference} · ${formatShortDate(d.created_at)}`,
          status: d.status,
        })),
    },
    {
      label: "Campaigns",
      perm: "campaigns.manage",
      run: async () =>
        ((await db.from("projects").select("id, title, slug, status").or(`title.ilike.${like},slug.ilike.${like},summary.ilike.${like}`).limit(8)).data ?? []).map((p) => ({
          href: `/admin/campaigns/edit?id=${p.id}`,
          title: p.title,
          meta: `/campaigns/${p.slug}`,
          status: p.status,
        })),
    },
    {
      label: "Volunteers",
      perm: "volunteers.manage",
      run: async () =>
        ((await db.from("volunteer_applications").select("id, full_name, email, status").or(`full_name.ilike.${like},email.ilike.${like},location.ilike.${like}`).limit(8)).data ?? []).map((v) => ({
          href: `/admin/volunteers/view?id=${v.id}`,
          title: v.full_name,
          meta: v.email,
          status: v.status,
        })),
    },
    {
      label: "Media",
      perm: "media.manage",
      run: async () =>
        ((await db.from("media").select("id, title, file_name, mime").or(`title.ilike.${like},file_name.ilike.${like},alt.ilike.${like}`).limit(8)).data ?? []).map((m) => ({
          href: `/admin/media?file=${m.id}`,
          title: m.title,
          meta: `${m.file_name} · ${m.mime}`,
        })),
    },
  ];

  const entryKeys = Object.values(COLLECTIONS as Record<string, CollectionDef>).filter((c) => can(staff.role, c.permission)).map((c) => c.key);
  const results = await Promise.all([
    ...groups.filter((g) => can(staff.role, g.perm)).map(async (g) => ({ label: g.label, hits: await g.run().catch(() => [] as Hit[]) })),
    entryKeys.length
      ? db
          .from("entries")
          .select("id, collection, title, slug, status")
          .in("collection", entryKeys)
          .or(`title.ilike.${like},slug.ilike.${like}`)
          .limit(15)
          .then(({ data }) => ({
            label: "Website content",
            hits: (data ?? []).map((e) => ({
              href: `/admin/${e.collection}/edit?id=${e.id}`,
              title: e.title,
              meta: `${(COLLECTIONS as Record<string, CollectionDef>)[e.collection]?.singular ?? e.collection} · ${e.slug}`,
              status: e.status,
            })),
          }))
      : Promise.resolve({ label: "Website content", hits: [] as Hit[] }),
  ]);
  const found = results.filter((r) => r.hits.length);

  return (
    <>
      {header}
      {found.length ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {found.map((g) => (
            <Panel key={g.label} title={`${g.label} (${g.hits.length})`} padded={false}>
              <ul className="divide-y divide-stone-100">
                {g.hits.map((h) => (
                  <li key={h.href}>
                    <Link href={h.href} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-50 sm:px-5">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-stone-900">{h.title}</span>
                        <span className="block truncate text-xs text-stone-500">{h.meta}</span>
                      </span>
                      {h.status && <StatusBadge status={h.status} />}
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </div>
      ) : (
        <Panel><EmptyState title="Nothing found" body="Try a name, email, payment reference or title." /></Panel>
      )}
    </>
  );
}
