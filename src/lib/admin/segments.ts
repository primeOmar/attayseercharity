import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { EmailCategory } from "@/lib/email";
import type { EmailList } from "@/lib/email-links";

export interface Recipient {
  email: string;
  name: string | null;
  profileId: string | null;
}

export interface Segment {
  key: string;
  label: string;
  description: string;
  category: EmailCategory;
  /** Marketing lists carry an unsubscribe link for this list. */
  list: EmailList | null;
}

export const SEGMENTS: Segment[] = [
  { key: "project_news", label: "Donors opted in to project news", description: "Donor accounts that ticked “tell me about new projects”.", category: "marketing", list: "projects" },
  { key: "newsletter", label: "Newsletter subscribers", description: "People who subscribed with the newsletter form.", category: "marketing", list: "newsletter" },
  { key: "reminders", label: "Donors opted in to giving reminders", description: "Accounts that asked for occasional giving reminders.", category: "marketing", list: "reminders" },
  { key: "volunteers", label: "Approved volunteers", description: "Operational messages to your active volunteer team.", category: "volunteer", list: null },
];

/** Resolve a segment (or "event:<id>") to consenting, active recipients, de-duplicated. */
export async function segmentRecipients(key: string): Promise<Recipient[]> {
  const db = createSupabaseAdmin();
  const { data: blocked } = await db.from("donor_records").select("email").eq("status", "deactivated");
  const deny = new Set((blocked ?? []).map((b) => b.email as string));
  let list: Recipient[] = [];

  if (key === "project_news" || key === "reminders") {
    const col = key === "project_news" ? "notify_projects" : "notify_reminders";
    const { data } = await db.from("profiles").select("id, email, full_name").eq(col, true).limit(50000);
    list = (data ?? []).map((p) => ({ email: (p.email as string).toLowerCase(), name: p.full_name as string | null, profileId: p.id as string }));
  } else if (key === "newsletter") {
    const { data } = await db.from("newsletter_subscribers").select("email").eq("status", "subscribed").limit(50000);
    list = (data ?? []).map((s) => ({ email: s.email as string, name: null, profileId: null }));
  } else if (key === "volunteers") {
    const { data } = await db.from("volunteer_applications").select("email, full_name").eq("status", "approved").limit(20000);
    list = (data ?? []).map((v) => ({ email: v.email as string, name: v.full_name as string, profileId: null }));
  } else if (key.startsWith("event:")) {
    const { data } = await db.from("event_registrations").select("email, full_name").eq("event_id", key.slice(6)).eq("status", "registered").limit(20000);
    list = (data ?? []).map((r) => ({ email: r.email as string, name: r.full_name as string, profileId: null }));
  }
  const seen = new Set<string>();
  return list.filter((r) => !deny.has(r.email) && !seen.has(r.email) && seen.add(r.email));
}

export function segmentInfo(key: string): Segment | null {
  if (key.startsWith("event:")) return { key, label: "Event registrants", description: "People registered for an event.", category: "event", list: null };
  return SEGMENTS.find((s) => s.key === key) ?? null;
}
