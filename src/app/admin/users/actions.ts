"use server";

import { redirect } from "next/navigation";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { isRole, ROLE_LABELS } from "@/lib/admin/permissions";
import { isAdminEmail } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { renderEmail } from "@/lib/donor-emails";
import { siteUrl } from "@/lib/site-url";

const back = (kind: "ok" | "error", msg: string) => redirect(`/admin/users?${kind}=${encodeURIComponent(msg)}`);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Give someone a staff role. Creates their account if needed and emails them a sign-in link. */
export async function inviteStaff(form: FormData) {
  const staff = await assertStaff("users.manage");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  const role = String(form.get("role") ?? "");
  if (!EMAIL.test(email)) back("error", "Enter a valid email address.");
  if (!isRole(role)) back("error", "Choose a role.");
  if (isAdminEmail(email)) back("error", "That address is a built-in super administrator (ADMIN_EMAILS) already.");

  const db = createSupabaseAdmin();
  let { data: profile } = await db.from("profiles").select("id, full_name").eq("email", email).maybeSingle();
  if (!profile) {
    const { data: created, error } = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: name ? { full_name: name } : undefined });
    if (error || !created.user) back("error", `Couldn’t create the account: ${error?.message ?? "unknown error"}`);
    // The on_auth_user_created trigger creates the profile row.
    profile = (await db.from("profiles").select("id, full_name").eq("id", created!.user!.id).maybeSingle()).data;
    if (!profile) back("error", "The account was created but its profile wasn’t. Check that migration 0001 ran.");
    if (name) await db.from("profiles").update({ full_name: name }).eq("id", profile!.id);
  }
  const { error } = await db.from("staff").upsert({ profile_id: profile!.id, role, status: "active", invited_by: staff.id, updated_at: new Date().toISOString() }, { onConflict: "profile_id" });
  if (error) back("error", error.message);

  const base = await siteUrl();
  const sent = await sendEmail({
    ...renderEmail(email, "You’ve been given access to the foundation dashboard", {
      heading: "Welcome to the team dashboard.",
      paragraphs: [
        name ? `Dear ${name.split(" ")[0]},` : "Hello,",
        `${staff.name} has given you ${ROLE_LABELS[role as keyof typeof ROLE_LABELS]} access to the Attayseer Development Foundation dashboard.`,
        "Sign in with this email address — we’ll send you a one-time code. There’s no password to remember.",
      ],
      cta: { label: "Sign in to the dashboard", href: `${base}/login?next=/admin` },
    }),
    log: { category: "admin", template: "staff_invite", sentBy: staff.id },
  });
  await audit(staff, { action: "users.invite", entity: "staff", entityId: profile!.id, summary: `Gave ${email} the ${role} role${sent ? "" : " (invite email not sent)"}`, after: { role } });
  back("ok", sent ? `${email} can now sign in as ${ROLE_LABELS[role as keyof typeof ROLE_LABELS]}. An invitation email was sent.` : `${email} has access, but the email couldn’t be sent — tell them to sign in at ${base}/login.`);
}

async function guard(targetId: string, actorId: string) {
  const db = createSupabaseAdmin();
  const { data: row } = await db.from("staff").select("role, status, profile:profile_id(email)").eq("profile_id", targetId).maybeSingle();
  if (!row) back("error", "Staff member not found.");
  const email = ((Array.isArray(row!.profile) ? row!.profile[0] : row!.profile) as { email?: string } | null)?.email ?? "";
  if (targetId === actorId) back("error", "You can’t change your own access. Ask another super administrator.");
  return { db, row: row!, email };
}

/** Keep at least one active super administrator in the table (bootstrap admins aside). */
async function lastSuperAdmin(db: ReturnType<typeof createSupabaseAdmin>, targetId: string) {
  const { count } = await db.from("staff").select("profile_id", { count: "exact", head: true }).eq("role", "super_admin").eq("status", "active").neq("profile_id", targetId);
  const bootstrap = (process.env.ADMIN_EMAILS ?? "").split(",").filter((e) => e.trim()).length;
  return !count && !bootstrap;
}

export async function changeRole(form: FormData) {
  const staff = await assertStaff("users.manage");
  const id = String(form.get("id") ?? "");
  const role = String(form.get("role") ?? "");
  if (!isRole(role)) back("error", "Invalid role.");
  const { db, row, email } = await guard(id, staff.id);
  if (row.role === "super_admin" && role !== "super_admin" && (await lastSuperAdmin(db, id))) back("error", "There must be at least one super administrator.");
  await db.from("staff").update({ role, updated_at: new Date().toISOString() }).eq("profile_id", id);
  await audit(staff, { action: "users.role", entity: "staff", entityId: id, summary: `${email}: ${row.role} → ${role}`, before: { role: row.role }, after: { role } });
  back("ok", `${email} is now ${ROLE_LABELS[role as keyof typeof ROLE_LABELS]}.`);
}

export async function setStaffStatus(form: FormData) {
  const staff = await assertStaff("users.manage");
  const id = String(form.get("id") ?? "");
  const status = form.get("status") === "suspended" ? "suspended" : "active";
  const { db, row, email } = await guard(id, staff.id);
  if (status === "suspended" && row.role === "super_admin" && (await lastSuperAdmin(db, id))) back("error", "There must be at least one active super administrator.");
  await db.from("staff").update({ status, updated_at: new Date().toISOString() }).eq("profile_id", id);
  await audit(staff, { action: `users.${status === "active" ? "reactivate" : "suspend"}`, entity: "staff", entityId: id, summary: `${status === "active" ? "Reactivated" : "Suspended"} ${email}` });
  back("ok", status === "active" ? `${email} can access the dashboard again.` : `${email} can no longer access the dashboard.`);
}

export async function removeStaff(form: FormData) {
  const staff = await assertStaff("users.manage");
  const id = String(form.get("id") ?? "");
  const { db, row, email } = await guard(id, staff.id);
  if (row.role === "super_admin" && (await lastSuperAdmin(db, id))) back("error", "There must be at least one super administrator.");
  await db.from("staff").delete().eq("profile_id", id);
  await audit(staff, { action: "users.remove", entity: "staff", entityId: id, summary: `Removed dashboard access for ${email} (was ${row.role})`, before: row });
  back("ok", `${email} no longer has dashboard access. Their donor account is unchanged.`);
}
