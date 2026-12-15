import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/session";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { getPrograms } from "@/lib/content/public";
import { formatDateTime, formatShortDate } from "@/lib/dates";
import { AdminPageHeader, DetailList, Panel, StatusBadge, filterInput } from "@/components/admin/ui";
import { ConfirmAction, SubmitButton } from "@/components/admin/controls";
import { deleteVolunteer, deleteVolunteerActivity, logVolunteerActivity, updateVolunteer } from "../actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Volunteer" };

export default async function VolunteerView({ searchParams }: PageProps<"/admin/volunteers/view">) {
  await requireStaff("volunteers.manage", "/admin/volunteers");
  const id = String((await searchParams).id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = createSupabaseAdmin();
  const [{ data: v }, { data: activity }, programs] = await Promise.all([
    db.from("volunteer_applications").select("*, reviewer:reviewed_by(full_name, email)").eq("id", id).maybeSingle(),
    db.from("volunteer_activity").select("*").eq("application_id", id).order("activity_date", { ascending: false }),
    getPrograms(),
  ]);
  if (!v) notFound();
  const reviewer = (Array.isArray(v.reviewer) ? v.reviewer[0] : v.reviewer) as { full_name?: string; email?: string } | null;
  const hours = (activity ?? []).reduce((n, a) => n + Number(a.hours ?? 0), 0);

  return (
    <>
      <AdminPageHeader
        title={v.full_name}
        description={<span className="inline-flex items-center gap-2">Applied {formatDateTime(v.created_at)} <StatusBadge status={v.status} /></span>}
        breadcrumb={[{ href: "/admin/volunteers", label: "Volunteers" }]}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Application">
            <DetailList
              items={[
                { label: "Email", value: <a href={`mailto:${v.email}`} className="hover:underline">{v.email}</a> },
                { label: "Phone", value: v.phone ? <a href={`tel:${v.phone}`} className="hover:underline">{v.phone}</a> : "—" },
                { label: "Location", value: v.location || "—" },
                { label: "Interests", value: (v.interests as string[]).join(", ") || "—" },
                { label: "Skills", value: v.skills || "—" },
                { label: "Availability", value: v.availability || "—" },
                { label: "Experience", value: v.experience ? <span className="whitespace-pre-line">{v.experience}</span> : "—" },
                { label: "Message", value: v.message ? <span className="whitespace-pre-line">{v.message}</span> : "—" },
                { label: "Reviewed", value: v.reviewed_at ? `${formatDateTime(v.reviewed_at)}${reviewer ? ` by ${reviewer.full_name || reviewer.email}` : ""}` : "Not yet" },
              ]}
            />
          </Panel>

          <Panel title="Activity log" description={`${(activity ?? []).length} entries · ${hours.toLocaleString()} hours recorded`}>
            <form action={logVolunteerActivity} className="mb-4 grid gap-2 sm:grid-cols-[9rem_6rem_1fr_auto] sm:items-end">
              <input type="hidden" name="id" value={id} />
              <label className="text-xs text-stone-600">Date<input type="date" name="activity_date" required className={cn(filterInput, "mt-1 w-full")} /></label>
              <label className="text-xs text-stone-600">Hours<input name="hours" inputMode="decimal" className={cn(filterInput, "mt-1 w-full")} /></label>
              <label className="text-xs text-stone-600">What they did<input name="description" required maxLength={1000} className={cn(filterInput, "mt-1 w-full")} /></label>
              <SubmitButton size="sm">Log</SubmitButton>
            </form>
            {activity?.length ? (
              <ul className="divide-y divide-stone-100 text-sm">
                {activity.map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-3 py-2">
                    <span>
                      <span className="font-medium text-stone-800">{formatShortDate(a.activity_date)}</span>
                      {a.hours ? <span className="text-stone-500"> · {a.hours} h</span> : null}
                      <span className="block text-stone-600">{a.description}</span>
                    </span>
                    <form action={deleteVolunteerActivity}>
                      <input type="hidden" name="id" value={id} />
                      <input type="hidden" name="activity" value={a.id} />
                      <button className="text-xs text-red-700 hover:underline">Remove</button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">Nothing logged yet.</p>
            )}
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Review">
            <form action={updateVolunteer} className="space-y-3">
              <input type="hidden" name="id" value={id} />
              <label className="block text-sm font-medium text-stone-800">
                Status
                <select name="status" defaultValue={v.status} className={cn(filterInput, "mt-1 w-full")}>
                  {["new", "contacted", "approved", "rejected", "inactive"].map((s) => (
                    <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-stone-800">
                Assigned programme
                <select name="assigned_program" defaultValue={v.assigned_program ?? ""} className={cn(filterInput, "mt-1 w-full")}>
                  <option value="">Not assigned</option>
                  {programs.map((p) => (
                    <option key={p.slug} value={p.title}>{p.title}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-stone-800">
                Internal notes
                <textarea name="admin_notes" defaultValue={v.admin_notes ?? ""} rows={4} maxLength={4000} className={cn(filterInput, "mt-1 h-auto w-full py-2")} />
              </label>
              <label className="flex items-start gap-2 text-xs text-stone-600">
                <input type="checkbox" name="notify" defaultChecked className="mt-0.5 accent-green-700" />
                When approving, send the welcome email (if “Volunteer approved” is switched on in Automated emails)
              </label>
              <SubmitButton size="sm">Save</SubmitButton>
            </form>
          </Panel>
          <Panel title="Contact">
            <div className="flex flex-wrap gap-2 text-sm">
              <a href={`mailto:${v.email}`} className="text-green-800 hover:underline">Email</a>
              {v.phone && <a href={`tel:${v.phone}`} className="text-green-800 hover:underline">Call</a>}
              {v.phone && <a href={`https://wa.me/${String(v.phone).replace(/\D/g, "")}`} target="_blank" rel="noopener" className="text-green-800 hover:underline">WhatsApp</a>}
              <Link href={`/admin/donors/view?email=${encodeURIComponent(v.email)}`} className="text-green-800 hover:underline">Donor record</Link>
            </div>
          </Panel>
          <Panel title="Delete application">
            <p className="mb-3 text-sm text-stone-600">For data-erasure requests. Removes the application and its activity log permanently.</p>
            <ConfirmAction action={deleteVolunteer} fields={{ id }} label="Delete permanently" size="sm" title={`Delete ${v.full_name}’s application?`} confirmLabel="Delete" requireText="DELETE" />
          </Panel>
        </aside>
      </div>
    </>
  );
}
