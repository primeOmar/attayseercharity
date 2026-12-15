"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { opsEmails } from "@/lib/donor-emails";
import { automationOn } from "@/lib/automations";

const STATUSES = ["new", "contacted", "approved", "rejected", "inactive"] as const;
const back = (id: string, kind: "ok" | "error", msg: string) => redirect(`/admin/volunteers/view?id=${id}&${kind}=${encodeURIComponent(msg)}`);

export async function updateVolunteer(form: FormData) {
  const staff = await assertStaff("volunteers.manage");
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!(STATUSES as readonly string[]).includes(status)) back(id, "error", "Invalid status.");
  const assigned = String(form.get("assigned_program") ?? "").trim().slice(0, 80) || null;
  const notes = String(form.get("admin_notes") ?? "").trim().slice(0, 4000) || null;
  const notify = form.get("notify") === "on";
  const db = createSupabaseAdmin();
  const { data: before } = await db.from("volunteer_applications").select("*").eq("id", id).maybeSingle();
  if (!before) redirect("/admin/volunteers?error=Not+found");
  const changed = before.status !== status;
  const { error } = await db
    .from("volunteer_applications")
    .update({ status, assigned_program: assigned, admin_notes: notes, ...(changed ? { reviewed_by: staff.id, reviewed_at: new Date().toISOString() } : {}) })
    .eq("id", id);
  if (error) back(id, "error", error.message);

  let note = "Saved.";
  if (changed && status === "approved" && notify && (await automationOn("volunteerApproved"))) {
    after(() =>
      sendEmail({
        ...opsEmails.volunteerApproved({ to: before.email, name: before.full_name, program: assigned }),
        idempotencyKey: `volunteer-approved-${id}`,
        log: { category: "volunteer", template: "volunteer_approved", sentBy: staff.id },
      }),
    );
    note = "Approved — a welcome email is on its way.";
  }
  await audit(staff, {
    action: "volunteer.update",
    entity: "volunteer_applications",
    entityId: id,
    summary: `${before.full_name}: ${changed ? `${before.status} → ${status}` : "details updated"}${assigned !== before.assigned_program ? `; programme ${assigned ?? "none"}` : ""}`,
    before: { status: before.status, assigned_program: before.assigned_program },
    after: { status, assigned_program: assigned },
  });
  back(id, "ok", note);
}

export async function logVolunteerActivity(form: FormData) {
  const staff = await assertStaff("volunteers.manage");
  const id = String(form.get("id") ?? "");
  const date = String(form.get("activity_date") ?? "");
  const description = String(form.get("description") ?? "").trim().slice(0, 1000);
  const hoursRaw = String(form.get("hours") ?? "").trim();
  const hours = hoursRaw ? Number(hoursRaw) : null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !description) back(id, "error", "Add a date and a description.");
  if (hours !== null && !(hours >= 0 && hours <= 24 * 31)) back(id, "error", "Hours must be a positive number.");
  const { error } = await createSupabaseAdmin().from("volunteer_activity").insert({ application_id: id, activity_date: date, hours, description, created_by: staff.id });
  if (error) back(id, "error", error.message);
  await audit(staff, { action: "volunteer.activity", entity: "volunteer_activity", entityId: id, summary: `Logged activity on ${date}${hours ? ` (${hours} h)` : ""}` });
  back(id, "ok", "Activity logged.");
}

export async function deleteVolunteerActivity(form: FormData) {
  const staff = await assertStaff("volunteers.manage");
  const id = String(form.get("id") ?? "");
  const activity = Number(form.get("activity"));
  await createSupabaseAdmin().from("volunteer_activity").delete().eq("id", activity).eq("application_id", id);
  await audit(staff, { action: "volunteer.activity_delete", entity: "volunteer_activity", entityId: String(activity), summary: "Deleted a volunteer activity entry" });
  back(id, "ok", "Entry removed.");
}

export async function deleteVolunteer(form: FormData) {
  const staff = await assertStaff("volunteers.manage");
  const id = String(form.get("id") ?? "");
  const db = createSupabaseAdmin();
  const { data: v } = await db.from("volunteer_applications").select("full_name, email, status").eq("id", id).maybeSingle();
  await db.from("volunteer_applications").delete().eq("id", id);
  await audit(staff, { action: "volunteer.delete", entity: "volunteer_applications", entityId: id, summary: `Deleted application of ${v?.full_name} (${v?.email}) — data erasure`, before: v });
  redirect(`/admin/volunteers?ok=${encodeURIComponent("Application and activity history deleted.")}`);
}
