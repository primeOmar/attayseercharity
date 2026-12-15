import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { money } from "@/lib/admin/campaign-stats";
import { channelLabel } from "@/lib/admin/analytics";
import { formatDateTime, formatShortDate } from "@/lib/dates";
import { AdminPageHeader, Badge, DetailList, Kpi, Panel, StatusBadge, Table, Td, Th, filterInput } from "@/components/admin/ui";
import { ConfirmAction, SubmitButton } from "@/components/admin/controls";
import { addDonorNote, deleteDonorNote, emailDonor, saveDonorRecord, setDonorStatus } from "../actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Donor" };

export default async function DonorView({ searchParams }: PageProps<"/admin/donors/view">) {
  const staff = await requireStaff("donors.view", "/admin/donors");
  const email = String((await searchParams).email ?? "").trim().toLowerCase();
  if (!email) notFound();
  const db = createSupabaseAdmin();
  const seeMoney = can(staff.role, "donations.view") || can(staff.role, "donors.view");
  const [{ data: o }, { data: gifts }, { data: notes }, { data: mails }, { data: vol }] = await Promise.all([
    db.from("donor_overview").select("*").eq("email", email).maybeSingle(),
    seeMoney ? db.from("donations").select("*").ilike("email", email).order("created_at", { ascending: false }).limit(200) : Promise.resolve({ data: [] as never[] }),
    db.from("donor_notes").select("*").eq("email", email).order("created_at", { ascending: false }).limit(100),
    db.from("email_log").select("id, subject, category, status, created_at").ilike("to_email", email).order("created_at", { ascending: false }).limit(50),
    db.from("volunteer_applications").select("id, status, created_at").eq("email", email).limit(5),
  ]);
  if (!o) notFound();
  const edit = can(staff.role, "donors.edit");
  const subs = [...new Map((gifts ?? []).filter((g) => g.type === "monthly" && g.subscription_code).map((g) => [g.subscription_code, g])).values()];

  return (
    <>
      <AdminPageHeader
        title={o.full_name || o.email}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {o.email} <StatusBadge status={o.status} /> {o.has_monthly && <Badge tone="green">Monthly donor</Badge>} {o.category && <Badge tone="gold">{o.category}</Badge>}
          </span>
        }
        breadcrumb={[{ href: "/admin/donors", label: "Donors" }]}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total given (KES)" value={money(Number(o.total_kes), "KES")} tone="green" hint={Number(o.total_usd) > 0 ? `+ ${money(Number(o.total_usd), "USD")}` : "Net of refunds"} />
        <Kpi label="Gifts" value={o.gifts} />
        <Kpi label="First gift" value={o.first_gift_at ? formatShortDate(o.first_gift_at) : "—"} />
        <Kpi label="Latest gift" value={o.last_gift_at ? formatShortDate(o.last_gift_at) : "—"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          {seeMoney && (
            <Panel title="Giving history" padded={false}>
              {gifts?.length ? (
                <div className="px-4 sm:px-5">
                  <Table>
                    <thead>
                      <tr>
                        <Th>Date</Th>
                        <Th className="text-right">Amount</Th>
                        <Th>Designation</Th>
                        <Th>Method</Th>
                        <Th>Status</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {gifts.map((g) => (
                        <tr key={g.id} className="hover:bg-stone-50">
                          <Td className="whitespace-nowrap">
                            <Link href={`/admin/donations/view?id=${g.id}`} className="hover:underline">
                              {formatDateTime(g.paid_at ?? g.created_at)}
                            </Link>
                          </Td>
                          <Td className="text-right tabular-nums">
                            {money(Number(g.amount), g.currency)}
                            {g.type === "monthly" && <span className="block text-xs text-stone-500">monthly</span>}
                          </Td>
                          <Td className="text-stone-600">{g.campaign_label || "General fund"}</Td>
                          <Td className="text-stone-600">{g.channel ? channelLabel(g.channel) : "—"}</Td>
                          <Td>
                            <StatusBadge status={g.status} />
                          </Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              ) : (
                <p className="p-5 text-sm text-stone-500">No donations recorded for this email.</p>
              )}
            </Panel>
          )}

          {subs.length > 0 && (
            <Panel title="Monthly giving">
              <ul className="space-y-2 text-sm">
                {subs.map((s) => (
                  <li key={s.subscription_code} className="flex flex-wrap justify-between gap-2">
                    <span>
                      {money(Number(s.amount), s.currency)} / month · <code className="text-xs">{s.subscription_code}</code>
                    </span>
                    <span className="text-stone-500">latest charge {formatShortDate(s.paid_at ?? s.created_at)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-stone-500">Donors manage or cancel monthly gifts themselves from their account (Paystack link), or Paystack’s dashboard.</p>
            </Panel>
          )}

          <Panel title="Notes" description="Internal only — never shown to the donor.">
            {edit && (
              <form action={addDonorNote} className="mb-4 space-y-2">
                <input type="hidden" name="email" value={email} />
                <textarea name="body" required maxLength={4000} rows={3} placeholder="e.g. Prefers phone calls; interested in water projects." aria-label="New note" className={cn(filterInput, "h-auto w-full py-2")} />
                <SubmitButton size="sm">Add note</SubmitButton>
              </form>
            )}
            {notes?.length ? (
              <ul className="space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-lg bg-stone-50 p-3 text-sm">
                    <p className="whitespace-pre-line text-stone-800">{n.body}</p>
                    <p className="mt-1 flex items-center justify-between text-xs text-stone-500">
                      {n.author_name ?? "Staff"} · {formatDateTime(n.created_at)}
                      {edit && (
                        <form action={deleteDonorNote}>
                          <input type="hidden" name="email" value={email} />
                          <input type="hidden" name="id" value={n.id} />
                          <button className="text-red-700 hover:underline">Delete</button>
                        </form>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">No notes yet.</p>
            )}
          </Panel>

          <Panel title="Email history" description="Emails the website sent to this address.">
            {mails?.length ? (
              <ul className="divide-y divide-stone-100 text-sm">
                {mails.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0 truncate text-stone-800">{m.subject}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-stone-500">
                      {m.category} · {formatDateTime(m.created_at)} <StatusBadge status={m.status} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-500">No emails logged yet.</p>
            )}
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Contact">
            <DetailList
              items={[
                { label: "Email", value: <a href={`mailto:${o.email}`} className="hover:underline">{o.email}</a> },
                { label: "Phone", value: o.phone || "—" },
                { label: "Country", value: o.country || "—" },
                { label: "Account", value: o.registered_at ? `Since ${formatShortDate(o.registered_at)}` : "No account (gave as a guest)" },
                { label: "Project news", value: o.notify_projects ? "Opted in" : "Not opted in" },
                { label: "Reminders", value: o.notify_reminders ? "Opted in" : "Not opted in" },
                ...(vol?.length ? [{ label: "Volunteer", value: <Link href={`/admin/volunteers/view?id=${vol[0].id}`} className="hover:underline">Application ({vol[0].status})</Link> }] : []),
              ]}
            />
          </Panel>

          {edit && (
            <Panel title="Category & tags">
              <form action={saveDonorRecord} className="space-y-3">
                <input type="hidden" name="email" value={email} />
                <label className="block text-sm font-medium text-stone-800">
                  Category
                  <input name="category" defaultValue={o.category ?? ""} list="donor-categories" maxLength={60} className={cn(filterInput, "mt-1 w-full")} />
                  <datalist id="donor-categories">
                    {["Individual", "Major donor", "Monthly supporter", "Institution", "Corporate", "Zakat payer"].map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
                <label className="block text-sm font-medium text-stone-800">
                  Tags <span className="font-normal text-stone-500">(comma-separated)</span>
                  <input name="tags" defaultValue={(o.tags as string[]).join(", ")} className={cn(filterInput, "mt-1 w-full")} />
                </label>
                <SubmitButton size="sm">Save</SubmitButton>
              </form>
            </Panel>
          )}

          {can(staff.role, "comms.send") && o.status === "active" && (
            <Panel title="Send an email">
              <form action={emailDonor} className="space-y-2">
                <input type="hidden" name="email" value={email} />
                <input name="subject" required maxLength={150} placeholder="Subject" aria-label="Subject" className={cn(filterInput, "w-full")} />
                <textarea name="body" required maxLength={8000} rows={5} placeholder="Message. Leave a blank line between paragraphs." aria-label="Message" className={cn(filterInput, "h-auto w-full py-2")} />
                <p className="text-xs text-stone-500">Replies go to {staff.email}.</p>
                <SubmitButton size="sm">Send</SubmitButton>
              </form>
            </Panel>
          )}

          {edit && (
            <Panel title="Account status">
              {o.status === "active" ? (
                <ConfirmAction
                  action={setDonorStatus}
                  fields={{ email, status: "deactivated" }}
                  label="Deactivate donor"
                  size="sm"
                  title="Deactivate this donor?"
                  body="They won’t be able to sign in and are excluded from bulk emails. Their giving history is kept, and Paystack monthly gifts are not cancelled."
                  confirmLabel="Deactivate"
                >
                  <label className="block text-sm font-medium text-stone-800">
                    Reason (for the audit log)
                    <input name="reason" maxLength={300} className={cn(filterInput, "mt-1 w-full")} />
                  </label>
                </ConfirmAction>
              ) : (
                <form action={setDonorStatus}>
                  <input type="hidden" name="email" value={email} />
                  <input type="hidden" name="status" value="active" />
                  <SubmitButton size="sm" variant="secondary">Reactivate donor</SubmitButton>
                </form>
              )}
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
