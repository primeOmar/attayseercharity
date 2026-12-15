"use server";

import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";

export async function setRegistrationStatus(form: FormData) {
  const staff = await assertStaff("events.manage");
  const id = String(form.get("id") ?? "");
  const event = String(form.get("event") ?? "");
  const status = String(form.get("status") ?? "");
  if (!["registered", "cancelled", "attended"].includes(status)) redirect(`/admin/events/edit?id=${event}&error=Invalid+status`);
  const db = createSupabaseAdmin();
  const { data: before } = await db.from("event_registrations").select("full_name, status").eq("id", id).maybeSingle();
  const { error } = await db.from("event_registrations").update({ status }).eq("id", id);
  if (error) redirect(`/admin/events/edit?id=${event}&error=${encodeURIComponent(error.message)}`);
  await audit(staff, { action: "events.registration", entity: "event_registrations", entityId: id, summary: `${before?.full_name}: ${before?.status} → ${status}` });
  redirect(`/admin/events/edit?id=${event}&ok=${encodeURIComponent("Registration updated.")}`);
}
