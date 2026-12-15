"use server";

import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { renderEmail } from "@/lib/donor-emails";

const norm = (v: FormDataEntryValue | null) => String(v ?? "").trim().toLowerCase();
const back = (email: string, kind: "ok" | "error", msg: string) => redirect(`/admin/donors/view?email=${encodeURIComponent(email)}&${kind}=${encodeURIComponent(msg)}`);

export async function saveDonorRecord(form: FormData) {
  const staff = await assertStaff("donors.edit");
  const email = norm(form.get("email"));
  const category = String(form.get("category") ?? "").trim().slice(0, 60) || null;
  const tags = [...new Set(String(form.get("tags") ?? "").split(",").map((t) => t.trim()).filter(Boolean).map((t) => t.slice(0, 40)))].slice(0, 20);
  const db = createSupabaseAdmin();
  const { data: before } = await db.from("donor_records").select("category, tags").eq("email", email).maybeSingle();
  const { error } = await db.from("donor_records").upsert({ email, category, tags, updated_at: new Date().toISOString(), updated_by: staff.id }, { onConflict: "email" });
  if (error) back(email, "error", error.message);
  await audit(staff, { action: "donor.update", entity: "donor_records", entityId: email, summary: `Updated category/tags for ${email}`, before, after: { category, tags } });
  back(email, "ok", "Saved.");
}

export async function addDonorNote(form: FormData) {
  const staff = await assertStaff("donors.edit");
  const email = norm(form.get("email"));
  const body = String(form.get("body") ?? "").trim().slice(0, 4000);
  if (!body) back(email, "error", "Write a note first.");
  const { error } = await createSupabaseAdmin().from("donor_notes").insert({ email, body, author_id: staff.id, author_name: staff.name });
  if (error) back(email, "error", error.message);
  await audit(staff, { action: "donor.note", entity: "donor_notes", entityId: email, summary: `Added a note to ${email}` });
  back(email, "ok", "Note added.");
}

export async function deleteDonorNote(form: FormData) {
  const staff = await assertStaff("donors.edit");
  const email = norm(form.get("email"));
  const id = Number(form.get("id"));
  const db = createSupabaseAdmin();
  const { data: note } = await db.from("donor_notes").select("*").eq("id", id).maybeSingle();
  await db.from("donor_notes").delete().eq("id", id);
  await audit(staff, { action: "donor.note_delete", entity: "donor_notes", entityId: String(id), summary: `Deleted a note on ${email}`, before: note });
  back(email, "ok", "Note deleted.");
}

/** Deactivate / reactivate a donor: blocks sign-in and excludes them from bulk email. */
export async function setDonorStatus(form: FormData) {
  const staff = await assertStaff("donors.edit");
  const email = norm(form.get("email"));
  const status = form.get("status") === "deactivated" ? "deactivated" : "active";
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300);
  const db = createSupabaseAdmin();
  const { error } = await db.from("donor_records").upsert({ email, status, updated_at: new Date().toISOString(), updated_by: staff.id }, { onConflict: "email" });
  if (error) back(email, "error", error.message);
  await db.from("profiles").update({ status }).eq("email", email);
  await audit(staff, { action: `donor.${status === "active" ? "reactivate" : "deactivate"}`, entity: "donor_records", entityId: email, summary: `${status === "active" ? "Reactivated" : "Deactivated"} ${email}${reason ? `: ${reason}` : ""}` });
  back(email, "ok", status === "active" ? "Donor reactivated." : "Donor deactivated. They can no longer sign in or receive bulk emails.");
}

/** One-to-one email from staff (replies go to the staff member). */
export async function emailDonor(form: FormData) {
  const staff = await assertStaff("comms.send");
  const email = norm(form.get("email"));
  const subject = String(form.get("subject") ?? "").trim().slice(0, 150);
  const body = String(form.get("body") ?? "").trim().slice(0, 8000);
  if (!subject || !body) back(email, "error", "Add a subject and a message.");
  const { data: p } = await createSupabaseAdmin().from("donor_overview").select("full_name").eq("email", email).maybeSingle();
  const mail = renderEmail(email, subject, {
    heading: subject,
    paragraphs: [p?.full_name ? `Dear ${String(p.full_name).split(" ")[0]},` : "Hello,", ...body.split(/\n{2,}/), `— ${staff.name}`],
  });
  const ok = await sendEmail({ ...mail, replyTo: staff.email, log: { category: "admin", template: "direct", sentBy: staff.id } });
  await audit(staff, { action: "donor.email", entity: "email", entityId: email, summary: `Emailed ${email}: “${subject}” (${ok ? "sent" : "failed"})` });
  back(email, ok ? "ok" : "error", ok ? "Email sent." : "The email couldn’t be sent. Check the email settings (SMTP or Resend).");
}
