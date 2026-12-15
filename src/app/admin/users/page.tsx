import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin/session";
import { PERMISSIONS, ROLE_DESCRIPTIONS, ROLE_LABELS, ROLE_PERMISSIONS, ROLES } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { supabaseConfigured } from "@/lib/supabase/env";
import { formatShortDate } from "@/lib/dates";
import { AdminPageHeader, Badge, Notice, Panel, StatusBadge, Table, Td, Th, filterInput } from "@/components/admin/ui";
import { ConfirmAction, SubmitButton } from "@/components/admin/controls";
import { changeRole, inviteStaff, removeStaff, setStaffStatus } from "./actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Users & roles" };

export default async function Users() {
  const me = await requireStaff("users.manage", "/admin/users");
  const header = <AdminPageHeader title="Users & roles" description="Who can use this dashboard and what each person can do. Permissions are enforced on the server for every page and action." />;
  if (!supabaseConfigured()) return <>{header}<Notice title="Database not connected">Staff accounts are stored in Supabase.</Notice></>;

  const db = createSupabaseAdmin();
  const { data, error } = await db.from("staff").select("profile_id, role, status, created_at, profile:profile_id(email, full_name)").order("created_at");
  if (error) return <>{header}<Notice tone="red" title="Couldn’t load staff">{error.message}. Run migration 0002.</Notice></>;
  const bootstrap = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  const rows = (data ?? []).map((r) => ({ ...r, profile: (Array.isArray(r.profile) ? r.profile[0] : r.profile) as { email: string; full_name: string | null } | null }));

  return (
    <>
      {header}
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Staff" padded={false}>
            <div className="px-4 sm:px-5">
              <Table>
                <thead><tr><Th>Person</Th><Th>Role</Th><Th>Status</Th><Th>Since</Th><Th className="text-right"><span className="sr-only">Actions</span></Th></tr></thead>
                <tbody>
                  {bootstrap.map((email) => (
                    <tr key={email}>
                      <Td><span className="font-medium text-stone-900">{email}</span><span className="block text-xs text-stone-500">Set in ADMIN_EMAILS (hosting settings)</span></Td>
                      <Td><Badge tone="gold">{ROLE_LABELS.super_admin}</Badge></Td>
                      <Td><StatusBadge status="active" /></Td>
                      <Td className="text-stone-500">—</Td>
                      <Td className="text-right text-xs text-stone-500">Change in hosting settings</Td>
                    </tr>
                  ))}
                  {rows.map((r) => {
                    const self = r.profile_id === me.id;
                    return (
                      <tr key={r.profile_id}>
                        <Td>
                          <span className="font-medium text-stone-900">{r.profile?.full_name || r.profile?.email}</span>
                          <span className="block text-xs text-stone-500">{r.profile?.email}{self && " · you"}</span>
                        </Td>
                        <Td>
                          {self ? (
                            ROLE_LABELS[r.role as keyof typeof ROLE_LABELS]
                          ) : (
                            <form action={changeRole} className="flex items-center gap-1.5">
                              <input type="hidden" name="id" value={r.profile_id} />
                              <select name="role" defaultValue={r.role} aria-label="Role" className={cn(filterInput, "h-8")}>
                                {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                              </select>
                              <SubmitButton size="sm" variant="secondary">Save</SubmitButton>
                            </form>
                          )}
                        </Td>
                        <Td><StatusBadge status={r.status} /></Td>
                        <Td className="whitespace-nowrap text-stone-500">{formatShortDate(r.created_at)}</Td>
                        <Td className="text-right">
                          {!self && (
                            <div className="flex justify-end gap-1.5">
                              <form action={setStaffStatus}>
                                <input type="hidden" name="id" value={r.profile_id} />
                                <input type="hidden" name="status" value={r.status === "active" ? "suspended" : "active"} />
                                <SubmitButton size="sm" variant="ghost">{r.status === "active" ? "Suspend" : "Reactivate"}</SubmitButton>
                              </form>
                              <ConfirmAction action={removeStaff} fields={{ id: r.profile_id }} label="Remove" variant="ghost" size="sm" title={`Remove ${r.profile?.email}?`} body="They lose dashboard access immediately. Their donor account and history are kept." confirmLabel="Remove access" />
                            </div>
                          )}
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
              {!rows.length && <p className="py-4 text-sm text-stone-500">No invited staff yet — only the ADMIN_EMAILS super administrators.</p>}
            </div>
          </Panel>

          <Panel title="What each role can do" padded={false}>
            <div className="px-4 sm:px-5">
              <Table className="[&_table]:min-w-[56rem]">
                <thead>
                  <tr>
                    <Th>Permission</Th>
                    {ROLES.map((r) => <Th key={r} className="text-center">{ROLE_LABELS[r].split(" ")[0]}</Th>)}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(PERMISSIONS).map(([key, label]) => (
                    <tr key={key}>
                      <Td className="text-stone-700">{label}</Td>
                      {ROLES.map((r) => (
                        <Td key={r} className="text-center">{(ROLE_PERMISSIONS[r] as readonly string[]).includes(key) ? <span aria-label="Yes" className="text-green-700">●</span> : <span aria-label="No" className="text-stone-300">–</span>}</Td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Add a staff member">
            <form action={inviteStaff} className="space-y-3">
              <label className="block text-sm font-medium text-stone-800">Email<input name="email" type="email" required className={cn(filterInput, "mt-1 w-full")} /></label>
              <label className="block text-sm font-medium text-stone-800">Name <span className="font-normal text-stone-500">(optional)</span><input name="name" maxLength={120} className={cn(filterInput, "mt-1 w-full")} /></label>
              <label className="block text-sm font-medium text-stone-800">
                Role
                <select name="role" required defaultValue="content" className={cn(filterInput, "mt-1 w-full")}>
                  {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
              </label>
              <SubmitButton>Give access & send invite</SubmitButton>
            </form>
          </Panel>
          <Panel title="Roles">
            <dl className="space-y-3 text-sm">
              {ROLES.map((r) => (
                <div key={r}>
                  <dt className="font-medium text-stone-900">{ROLE_LABELS[r]}</dt>
                  <dd className="text-stone-600">{ROLE_DESCRIPTIONS[r]}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </aside>
      </div>
    </>
  );
}
