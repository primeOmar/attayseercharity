import { NextResponse, type NextRequest } from "next/server";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import type { Permission } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { COLLECTIONS, isCollectionKey, type CollectionDef } from "@/lib/content/collections";
import { toCsv } from "@/lib/csv";
import { channelLabel, loadDonations } from "@/lib/admin/analytics";

/**
 * CSV exports for the admin. Every export is permission-checked and written
 * to the audit log (exports contain personal data).
 *   ?type=entries&collection=news
 *   ?type=registrations&event=<id>
 *   ?type=donations[&from=YYYY-MM-DD&to=YYYY-MM-DD&status=&campaign=]
 *   ?type=donors | volunteers | subscribers | audit
 */
const PERMS: Record<string, Permission> = {
  registrations: "events.manage",
  donations: "donations.view",
  donors: "donors.export",
  volunteers: "volunteers.manage",
  subscribers: "comms.send",
  audit: "audit.view",
};

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") ?? "";
  let permission: Permission | undefined = PERMS[type];
  let def: CollectionDef | null = null;
  if (type === "entries") {
    const c = sp.get("collection");
    if (!isCollectionKey(c)) return NextResponse.json({ error: "Unknown collection" }, { status: 400 });
    def = COLLECTIONS[c] as CollectionDef;
    permission = def.permission;
  }
  if (!permission) return NextResponse.json({ error: "Unknown export" }, { status: 400 });

  let staff;
  try {
    staff = await assertStaff(permission);
  } catch {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  const db = createSupabaseAdmin();
  let headers: string[] = [];
  let rows: unknown[][] = [];
  let name = type;

  switch (type) {
    case "entries": {
      const { data } = await db.from("entries").select("*").eq("collection", def!.key).order("sort_order").limit(5000);
      const fieldNames = def!.fields.map((f) => f.name);
      headers = ["Title", "Slug", "Status", "Featured", "Published at", "Updated at", ...def!.fields.map((f) => f.label)];
      rows = (data ?? []).map((r) => {
        const d = (r.data ?? {}) as Record<string, unknown>;
        return [r.title, r.slug, r.status, r.featured ? "yes" : "", r.published_at, r.updated_at, ...fieldNames.map((n) => {
          const v = d[n];
          return v && typeof v === "object" && "src" in (v as object) ? (v as { src: string }).src : v;
        })];
      });
      name = def!.key;
      break;
    }
    case "registrations": {
      const event = sp.get("event") ?? "";
      const [{ data: ev }, { data }] = await Promise.all([
        db.from("entries").select("slug").eq("id", event).maybeSingle(),
        db.from("event_registrations").select("*").eq("event_id", event).order("created_at"),
      ]);
      headers = ["Name", "Email", "Phone", "Guests", "Status", "Registered at"];
      rows = (data ?? []).map((r) => [r.full_name, r.email, r.phone, r.guests, r.status, r.created_at]);
      name = `registrations-${ev?.slug ?? event}`;
      break;
    }
    case "donations": {
      const from = sp.get("from") ? new Date(`${sp.get("from")}T00:00:00+03:00`) : undefined;
      const to = sp.get("to") ? new Date(`${sp.get("to")}T23:59:59.999+03:00`) : undefined;
      let list = await loadDonations({ from, to, statuses: sp.get("status") ? [sp.get("status")!] : undefined });
      if (sp.get("campaign")) list = list.filter((d) => (d.campaign ?? "general") === sp.get("campaign"));
      headers = ["Date", "Reference", "Status", "Donor", "Email", "Anonymous", "Amount", "Currency", "Fees", "Refunded", "Net", "Pledged", "Pledged currency", "Type", "Channel", "Country", "Campaign", "Provider", "Verified at"];
      rows = list.map((d) => [
        d.paid_at ?? d.created_at, d.reference, d.status, d.donor_name, d.email, d.anonymous ? "yes" : "", d.amount, d.currency, d.fees, d.refunded_amount,
        Number(d.amount) - Number(d.fees) - Number(d.refunded_amount), d.pledged_amount, d.pledged_currency, d.type, d.channel ? channelLabel(d.channel) : "", d.country,
        d.campaign_label ?? d.campaign, d.provider, d.verified_at,
      ]);
      name = `donations${sp.get("from") ? `-${sp.get("from")}` : ""}${sp.get("to") ? `-to-${sp.get("to")}` : ""}`;
      break;
    }
    case "donors": {
      const { data } = await db.from("donor_overview").select("*").order("last_gift_at", { ascending: false, nullsFirst: false }).limit(20000);
      headers = ["Name", "Email", "Phone", "Country", "Registered", "Gifts", "Total KES", "Total USD", "First gift", "Last gift", "Monthly", "Category", "Tags", "Status", "Project updates opt-in", "Reminders opt-in"];
      rows = (data ?? []).map((r) => [r.full_name, r.email, r.phone, r.country, r.registered_at, r.gifts, r.total_kes, r.total_usd, r.first_gift_at, r.last_gift_at, r.has_monthly ? "yes" : "", r.category, r.tags, r.status, r.notify_projects ? "yes" : "", r.notify_reminders ? "yes" : ""]);
      break;
    }
    case "volunteers": {
      let q = db.from("volunteer_applications").select("*").order("created_at", { ascending: false }).limit(20000);
      if (sp.get("status")) q = q.eq("status", sp.get("status")!);
      const { data } = await q;
      headers = ["Name", "Email", "Phone", "Location", "Interests", "Skills", "Availability", "Experience", "Status", "Assigned programme", "Applied", "Reviewed"];
      rows = (data ?? []).map((r) => [r.full_name, r.email, r.phone, r.location, r.interests, r.skills, r.availability, r.experience, r.status, r.assigned_program, r.created_at, r.reviewed_at]);
      break;
    }
    case "subscribers": {
      const { data } = await db.from("newsletter_subscribers").select("*").order("subscribed_at", { ascending: false }).limit(50000);
      headers = ["Email", "Status", "Source", "Subscribed", "Unsubscribed"];
      rows = (data ?? []).map((r) => [r.email, r.status, r.source, r.subscribed_at, r.unsubscribed_at]);
      break;
    }
    case "audit": {
      const { data } = await db.from("audit_log").select("*").order("created_at", { ascending: false }).limit(20000);
      headers = ["Time", "Actor", "Action", "Entity", "Entity ID", "Summary", "IP"];
      rows = (data ?? []).map((r) => [r.created_at, r.actor_email, r.action, r.entity, r.entity_id, r.summary, r.ip]);
      break;
    }
  }

  await audit(staff, { action: "export.csv", entity: type, entityId: def?.key ?? sp.get("event") ?? undefined, summary: `Exported ${rows.length} ${name} row(s) to CSV` });
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(toCsv(headers, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
