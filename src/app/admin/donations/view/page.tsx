import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { channelLabel } from "@/lib/admin/analytics";
import { money } from "@/lib/admin/campaign-stats";
import { formatDateTime } from "@/lib/dates";
import { paystackTestMode } from "@/lib/paystack";
import { AdminPageHeader, DetailList, Notice, Panel, StatusBadge, Table, Td, Th, filterInput } from "@/components/admin/ui";
import { ConfirmAction, SubmitButton } from "@/components/admin/controls";
import { refundDonation, reverifyDonation } from "../actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Donation" };

export default async function DonationView({ searchParams }: PageProps<"/admin/donations/view">) {
  const staff = await requireStaff("donations.view", "/admin/donations");
  const id = String((await searchParams).id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = createSupabaseAdmin();
  const { data: d } = await db.from("donations").select("*").eq("id", id).maybeSingle();
  if (!d) notFound();

  const [{ data: events }, { data: trail }] = await Promise.all([
    db.from("webhook_events").select("id, event, received_at, processed_at, error").eq("reference", d.reference).order("received_at", { ascending: false }).limit(20),
    can(staff.role, "audit.view")
      ? db.from("audit_log").select("id, actor_email, action, summary, created_at").eq("entity", "donations").eq("entity_id", id).order("created_at", { ascending: false }).limit(20)
      : Promise.resolve({ data: [] as never[] }),
  ]);

  const net = Number(d.amount) - Number(d.fees) - Number(d.refunded_amount);
  const remaining = Number(d.amount) - Number(d.refunded_amount);
  const refundRequests = ((d.metadata as { refund_requests?: { at: string; by: string; amount: number; reason: string; provider_status: string }[] })?.refund_requests ?? []);

  return (
    <>
      <AdminPageHeader
        title={`${money(Number(d.amount), d.currency)} from ${d.donor_name || d.email}`}
        description={<span className="inline-flex flex-wrap items-center gap-2">Reference <code className="rounded bg-stone-100 px-1.5 text-sm">{d.reference}</code> <StatusBadge status={d.status} /></span>}
        breadcrumb={[{ href: "/admin/donations", label: "Donations" }]}
      />
      {paystackTestMode() && <div className="mb-6"><Notice title="Paystack test mode">Test keys are configured; test transactions are not real money.</Notice></div>}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Payment">
            <DetailList
              items={[
                { label: "Status", value: <StatusBadge status={d.status} /> },
                { label: "Amount charged", value: money(Number(d.amount), d.currency) },
                ...(d.pledged_amount && d.pledged_currency && d.pledged_currency !== d.currency ? [{ label: "Donor chose", value: money(Number(d.pledged_amount), d.pledged_currency) }] : []),
                { label: "Processing fees", value: money(Number(d.fees), d.currency) },
                { label: "Refunded", value: money(Number(d.refunded_amount), d.currency) },
                { label: "Net to the foundation", value: <strong>{money(net, d.currency)}</strong> },
                { label: "Type", value: d.type === "monthly" ? `Monthly${d.subscription_code ? ` (${d.subscription_code})` : ""}` : "One-time" },
                { label: "Method", value: d.channel ? channelLabel(d.channel) : "—" },
                { label: "Country", value: d.country || "—" },
                { label: "Designation", value: d.campaign_label || (d.campaign && d.campaign !== "general" ? d.campaign : "General fund") },
                { label: "Paid", value: formatDateTime(d.paid_at) },
                { label: "Created", value: formatDateTime(d.created_at) },
              ]}
            />
          </Panel>

          <Panel title="Provider evidence" description="Where this record came from. Statuses are only ever set from these sources.">
            <DetailList
              items={[
                { label: "Provider", value: d.provider },
                { label: "Provider transaction ID", value: d.provider_id || "—" },
                { label: "Last verified", value: d.verified_at ? formatDateTime(d.verified_at) : "Not yet verified" },
              ]}
            />
            {events?.length ? (
              <div className="mt-4">
                <Table>
                  <thead>
                    <tr>
                      <Th>Webhook event</Th>
                      <Th>Received</Th>
                      <Th>Processed</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((e) => (
                      <tr key={e.id}>
                        <Td className="font-mono text-xs">{e.event}</Td>
                        <Td className="text-stone-500">{formatDateTime(e.received_at)}</Td>
                        <Td className={e.error ? "text-red-700" : "text-stone-500"}>{e.error ? `Error: ${e.error}` : formatDateTime(e.processed_at)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-stone-500">No webhook deliveries logged for this reference (it may have been recorded by verification or sync).</p>
            )}
          </Panel>

          {trail && trail.length > 0 && (
            <Panel title="Staff actions on this donation">
              <ul className="space-y-2 text-sm">
                {trail.map((a) => (
                  <li key={a.id}>
                    <span className="text-stone-500">{formatDateTime(a.created_at)}</span> · <span className="font-medium text-stone-800">{a.actor_email}</span> — {a.summary}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <aside className="space-y-4">
          <Panel title="Donor">
            <DetailList
              items={[
                { label: "Name", value: d.donor_name || "—" },
                { label: "Email", value: d.email },
                { label: "Public", value: d.anonymous ? "Gave anonymously" : "Name may be shown" },
              ]}
            />
            {can(staff.role, "donors.view") && (
              <Link href={`/admin/donors/view?email=${encodeURIComponent(d.email)}`} className="mt-3 inline-block text-sm font-medium text-green-800 hover:underline">
                Donor profile & history →
              </Link>
            )}
          </Panel>

          {can(staff.role, "donations.reconcile") && d.provider === "paystack" && (
            <Panel title="Re-verify">
              <p className="mb-3 text-sm text-stone-600">Fetch the latest status, fees and refund state of this payment from Paystack.</p>
              <form action={reverifyDonation}>
                <input type="hidden" name="id" value={d.id} />
                <SubmitButton size="sm" variant="secondary">Re-verify with Paystack</SubmitButton>
              </form>
            </Panel>
          )}

          {can(staff.role, "donations.refund") && (d.status === "successful" || d.status === "refunded") && remaining > 0 && (
            <Panel title="Refund">
              <p className="mb-3 text-sm text-stone-600">Refunds are processed by Paystack back to the donor’s original payment method. The record updates when Paystack confirms.</p>
              <ConfirmAction
                action={refundDonation}
                fields={{ id: d.id }}
                label="Request refund…"
                size="sm"
                title="Refund this donation?"
                body={`Up to ${money(remaining, d.currency)} can be refunded. This is logged with your name and reason.`}
                confirmLabel="Request refund"
                requireText="REFUND"
              >
                <label className="block text-sm font-medium text-stone-800">
                  Amount ({d.currency}) — leave empty for the full {remaining.toLocaleString()}
                  <input name="amount" inputMode="decimal" className={cn(filterInput, "mt-1 w-full")} />
                </label>
                <label className="block text-sm font-medium text-stone-800">
                  Reason (required)
                  <textarea name="reason" required minLength={5} maxLength={200} rows={2} className={cn(filterInput, "mt-1 h-auto w-full py-2")} />
                </label>
              </ConfirmAction>
              {refundRequests.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-stone-500">
                  {refundRequests.map((r, i) => (
                    <li key={i}>
                      {formatDateTime(r.at)}: {r.by} requested {money(r.amount, d.currency)} ({r.provider_status})
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}
