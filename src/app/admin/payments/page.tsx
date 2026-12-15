import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { paystackConfigured, paystackTestMode, paystackUsdEnabled } from "@/lib/paystack";
import { paymentSettings } from "@/lib/payment-settings";
import { money } from "@/lib/admin/campaign-stats";
import { daysAgoIso, formatDateTime } from "@/lib/dates";
import { siteUrl } from "@/lib/site-url";
import { AdminPageHeader, Badge, DetailList, Kpi, LinkButton, Notice, Panel, StatusBadge, Table, Td, Th, filterInput } from "@/components/admin/ui";
import { SubmitButton } from "@/components/admin/controls";
import { syncWithProvider } from "../donations/actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments & reconciliation" };

const OTHER_PROVIDERS = [
  { name: "M-Pesa (direct Daraja)", note: "M-Pesa is already accepted through Paystack’s mobile-money channel." },
  { name: "Flutterwave", note: "Not connected. Needs an integration and API keys." },
  { name: "Pesapal", note: "Not connected. Needs an integration and API keys." },
  { name: "Stripe", note: "Not connected. Needs an integration and API keys." },
  { name: "PayPal", note: "Not connected. Needs an integration and API keys." },
];

export default async function Payments() {
  const staff = await requireStaff("donations.reconcile", "/admin/payments");
  const base = await siteUrl();
  const settings = await paymentSettings();
  const header = (
    <AdminPageHeader
      title="Payments & reconciliation"
      description="Provider connection, webhook health and syncing donations with Paystack."
      actions={can(staff.role, "payments.manage") ? <LinkButton href="/admin/payments/settings" variant="primary">Payment settings</LinkButton> : undefined}
    />
  );

  const db = supabaseConfigured() ? createSupabaseAdmin() : null;
  const since = daysAgoIso(7);
  const [events, errors, pending, failed] = db
    ? await Promise.all([
        db.from("webhook_events").select("id, event, reference, received_at, processed_at, error").order("received_at", { ascending: false }).limit(25),
        db.from("webhook_events").select("id", { count: "exact", head: true }).not("error", "is", null).gte("received_at", since),
        db.from("donations").select("id, reference, email, amount, currency, status, created_at").eq("status", "pending").lt("created_at", daysAgoIso(1 / 24)).order("created_at", { ascending: false }).limit(15),
        db.from("donations").select("id, reference, email, amount, currency, status, created_at").eq("status", "failed").order("created_at", { ascending: false }).limit(15),
      ])
    : [null, null, null, null];
  const lastEvent = events?.data?.[0];

  return (
    <>
      {header}
      {!paystackConfigured() && <div className="mb-6"><Notice tone="red" title="Paystack isn’t connected">Set PAYSTACK_SECRET_KEY (and NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY if used) in the hosting environment. Keys are never stored in the database.</Notice></div>}
      {!settings.enabled && <div className="mb-6"><Notice title="Online giving is switched off">The donate form shows a “paused” message. Turn it back on in Payment settings.</Notice></div>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Paystack" value={paystackConfigured() ? (paystackTestMode() ? "Test mode" : "Live") : "Not connected"} tone={paystackConfigured() ? (paystackTestMode() ? "gold" : "green") : "red"} />
        <Kpi label="Last webhook" value={lastEvent ? formatDateTime(lastEvent.received_at) : "None yet"} />
        <Kpi label="Webhook errors (7 days)" value={errors?.count ?? 0} tone={errors?.count ? "red" : "neutral"} />
        <Kpi label="Stale pending payments" value={pending?.data?.length ?? 0} hint="Pending for over an hour" tone={pending?.data?.length ? "gold" : "neutral"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Paystack connection">
          <DetailList
            items={[
              { label: "Status", value: paystackConfigured() ? <Badge tone="green">Connected</Badge> : <Badge tone="red">Not connected</Badge> },
              { label: "Mode", value: paystackTestMode() ? "Test (no real money)" : paystackConfigured() ? "Live" : "—" },
              { label: "USD settlement", value: paystackUsdEnabled() ? "Charged in USD" : "USD gifts charged as KES equivalent" },
              { label: "Webhook URL", value: <code className="text-xs break-all">{base}/api/paystack/webhook</code> },
              { label: "Signature check", value: "HMAC-SHA512 with the secret key; duplicates ignored" },
              { label: "Currencies offered", value: settings.currencies.join(", ") },
              { label: "Monthly giving", value: settings.monthly ? "Offered" : "Off" },
              { label: "Checkout methods", value: settings.channels.length ? settings.channels.join(", ") : "All methods enabled on your Paystack account" },
            ]}
          />
          <p className="mt-3 text-xs text-stone-500">Card and M-Pesa details are entered on Paystack’s secure page and never touch this website.</p>
        </Panel>

        <Panel title="Sync with Paystack" description="Re-reads Paystack and stores any payment the webhook missed. Also runs nightly.">
          <form action={syncWithProvider} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="back" value="/admin/payments" />
            <label className="text-sm text-stone-700">
              Look back
              <select name="days" defaultValue="30" className={cn(filterInput, "mt-1 block")}>
                <option value="1">1 day</option>
                <option value="7">7 days</option>
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="366">12 months</option>
              </select>
            </label>
            <SubmitButton>Sync now</SubmitButton>
          </form>
          <div className="mt-5 border-t border-stone-100 pt-4">
            <h3 className="text-sm font-semibold text-stone-900">Other providers</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {OTHER_PROVIDERS.map((p) => (
                <li key={p.name} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-stone-800">{p.name}</span>
                  <span className="text-xs text-stone-500">{p.note}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel title="Recent webhook deliveries" padded={false} className="xl:col-span-2">
          <div className="px-4 sm:px-5">
            <Table>
              <thead><tr><Th>Received</Th><Th>Event</Th><Th>Reference</Th><Th>Result</Th></tr></thead>
              <tbody>
                {(events?.data ?? []).map((e) => (
                  <tr key={e.id}>
                    <Td className="whitespace-nowrap text-stone-500">{formatDateTime(e.received_at)}</Td>
                    <Td className="font-mono text-xs">{e.event}</Td>
                    <Td className="font-mono text-xs">{e.reference ?? "—"}</Td>
                    <Td>{e.error ? <span className="text-red-700">{e.error}</span> : e.processed_at ? <StatusBadge status="processed" /> : <StatusBadge status="pending" />}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            {!events?.data?.length && <p className="py-6 text-center text-sm text-stone-500">No webhook deliveries yet. Add the webhook URL above in Paystack → Settings → API Keys & Webhooks.</p>}
          </div>
        </Panel>

        {[{ title: "Pending for over an hour", rows: pending?.data ?? [] }, { title: "Recent failed payments", rows: failed?.data ?? [] }].map((block) => (
          <Panel key={block.title} title={block.title} padded={false}>
            {block.rows.length ? (
              <ul className="divide-y divide-stone-100 text-sm">
                {block.rows.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
                    <Link href={`/admin/donations/view?id=${d.id}`} className="min-w-0 truncate text-stone-800 hover:underline">{d.email}</Link>
                    <span className="flex items-center gap-2 text-xs text-stone-500">{money(Number(d.amount), d.currency)} · {formatDateTime(d.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="p-5 text-sm text-stone-500">None.</p>
            )}
          </Panel>
        ))}
      </div>
    </>
  );
}
