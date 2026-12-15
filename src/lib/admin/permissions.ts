/**
 * Role-based access control. Shared by server checks (the real gate) and the
 * admin UI (which only hides what a role can't use).
 */

export const ROLES = ["super_admin", "admin", "finance", "content", "campaigns", "volunteers"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: "Super administrator",
  admin: "Administrator",
  finance: "Finance manager",
  content: "Content editor",
  campaigns: "Campaign manager",
  volunteers: "Volunteer manager",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  super_admin: "Everything, including staff accounts, payment settings and the audit log.",
  admin: "Website content, donors, campaigns, programmes and operations. No staff management.",
  finance: "Donations, reconciliation, refunds, financial reports and donor giving history.",
  content: "Pages, homepage, navigation, media, news, SEO and website settings.",
  campaigns: "Campaigns, targets, updates and campaign reports.",
  volunteers: "Volunteer applications, assignments and activity.",
};

export const PERMISSIONS = {
  "dashboard.view": "See the overview dashboard",
  "content.edit": "Edit website content, pages and media",
  "content.publish": "Publish website content",
  "settings.edit": "Change global website settings",
  "seo.edit": "Manage SEO settings",
  "media.manage": "Upload, replace and delete media",
  "campaigns.manage": "Create and manage campaigns",
  "programs.manage": "Manage programmes and impact projects",
  "events.manage": "Manage events and registrations",
  "donors.view": "View donor records",
  "donors.edit": "Edit donor records, notes and status",
  "donors.export": "Export donor records",
  "donations.view": "View donations and transactions",
  "donations.reconcile": "Sync and re-verify donations with the payment provider",
  "donations.refund": "Issue refunds through the payment provider",
  "reports.view": "View financial reports and exports",
  "payments.manage": "Configure payment providers",
  "volunteers.manage": "Manage volunteer applications",
  "comms.send": "Send individual and bulk emails",
  "comms.templates": "Manage email templates and automations",
  "users.manage": "Manage staff accounts and roles",
  "audit.view": "View the audit log",
} as const;
export type Permission = keyof typeof PERMISSIONS;

const ALL = Object.keys(PERMISSIONS) as Permission[];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  super_admin: ALL,
  admin: ALL.filter((p) => !["users.manage", "payments.manage", "donations.refund"].includes(p)),
  finance: ["dashboard.view", "donors.view", "donors.export", "donations.view", "donations.reconcile", "donations.refund", "reports.view", "audit.view"],
  content: ["dashboard.view", "content.edit", "content.publish", "settings.edit", "seo.edit", "media.manage", "programs.manage", "events.manage"],
  campaigns: ["dashboard.view", "campaigns.manage", "media.manage", "donations.view", "reports.view", "comms.send"],
  volunteers: ["dashboard.view", "volunteers.manage", "events.manage", "comms.send"],
};

export function can(role: Role | null | undefined, permission: Permission) {
  return Boolean(role && ROLE_PERMISSIONS[role]?.includes(permission));
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
