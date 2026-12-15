import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getDonor, isAdminEmail } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { can, isRole, ROLE_PERMISSIONS, type Permission, type Role } from "./permissions";

export interface Staff {
  id: string;
  email: string;
  name: string;
  role: Role;
  permissions: readonly Permission[];
  /** Listed in ADMIN_EMAILS: always a super administrator, cannot be suspended. */
  bootstrap: boolean;
}

/**
 * The signed-in staff member, or null for donors and visitors. Reads the
 * session cookie, so render callers behind <Suspense>. Every admin page and
 * server action goes through this — the sidebar hiding links is cosmetic.
 */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const donor = await getDonor();
  if (!donor) return null;

  const base = { id: donor.id, email: donor.email, name: donor.fullName ?? donor.email.split("@")[0] };
  if (isAdminEmail(donor.email)) {
    return { ...base, role: "super_admin", permissions: ROLE_PERMISSIONS.super_admin, bootstrap: true };
  }
  const { data } = await createSupabaseAdmin().from("staff").select("role, status").eq("profile_id", donor.id).maybeSingle();
  if (!data || data.status !== "active" || !isRole(data.role)) return null;
  return { ...base, role: data.role, permissions: ROLE_PERMISSIONS[data.role], bootstrap: false };
});

/** For pages: sends visitors to sign in, and staff without the permission to the overview. */
export async function requireStaff(permission?: Permission, next = "/admin"): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) {
    const donor = await getDonor();
    redirect(donor ? "/account?notice=staff-only" : `/login?next=${encodeURIComponent(next)}`);
  }
  if (permission && !can(staff.role, permission)) redirect("/admin?denied=1");
  return staff;
}

export class PermissionError extends Error {
  constructor(permission: string) {
    super(`You don’t have permission to do that (${permission}).`);
  }
}

/** For server actions and route handlers: throws instead of redirecting. */
export async function assertStaff(permission: Permission): Promise<Staff> {
  const staff = await getStaff();
  if (!staff || !can(staff.role, permission)) throw new PermissionError(permission);
  return staff;
}
