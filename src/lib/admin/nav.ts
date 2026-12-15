import type { Permission } from "./permissions";

/** Admin sidebar. Each link names the permission it needs (checked again on the server). */
export interface NavLink {
  href: string;
  label: string;
  icon: IconName;
  permission: Permission;
}
export interface NavGroup {
  label: string;
  links: NavLink[];
}

export type IconName =
  | "overview" | "globe" | "file" | "layout" | "image" | "coins" | "users" | "flag" | "target" | "layers" | "hand"
  | "calendar" | "news" | "quote" | "handshake" | "send" | "mail" | "chart" | "wallet" | "shield" | "search"
  | "settings" | "plug" | "history" | "menu";

export const ADMIN_NAV: NavGroup[] = [
  {
    label: "Dashboard",
    links: [{ href: "/admin", label: "Overview", icon: "overview", permission: "dashboard.view" }],
  },
  {
    label: "Website",
    links: [
      { href: "/admin/website", label: "Website management", icon: "globe", permission: "content.edit" },
      { href: "/admin/website/homepage", label: "Homepage builder", icon: "layout", permission: "content.edit" },
      { href: "/admin/website/pages", label: "Pages & content", icon: "file", permission: "content.edit" },
      { href: "/admin/website/navigation", label: "Navigation & footer", icon: "menu", permission: "content.edit" },
      { href: "/admin/media", label: "Media library", icon: "image", permission: "media.manage" },
      { href: "/admin/website/seo", label: "SEO", icon: "search", permission: "seo.edit" },
      { href: "/admin/website/settings", label: "Website settings", icon: "settings", permission: "settings.edit" },
    ],
  },
  {
    label: "Fundraising",
    links: [
      { href: "/admin/donations", label: "Donations", icon: "coins", permission: "donations.view" },
      { href: "/admin/donors", label: "Donors", icon: "users", permission: "donors.view" },
      { href: "/admin/campaigns", label: "Campaigns", icon: "flag", permission: "campaigns.manage" },
    ],
  },
  {
    label: "Programmes & community",
    links: [
      { href: "/admin/programs", label: "Programmes", icon: "layers", permission: "programs.manage" },
      { href: "/admin/projects", label: "Projects & impact", icon: "target", permission: "programs.manage" },
      { href: "/admin/volunteers", label: "Volunteers", icon: "hand", permission: "volunteers.manage" },
      { href: "/admin/events", label: "Events", icon: "calendar", permission: "events.manage" },
      { href: "/admin/news", label: "News & stories", icon: "news", permission: "content.edit" },
      { href: "/admin/testimonials", label: "Testimonials", icon: "quote", permission: "content.edit" },
      { href: "/admin/partners", label: "Partners & sponsors", icon: "handshake", permission: "content.edit" },
    ],
  },
  {
    label: "Communication",
    links: [
      { href: "/admin/communications", label: "Communication centre", icon: "send", permission: "comms.send" },
      { href: "/admin/email_templates", label: "Email templates", icon: "mail", permission: "comms.templates" },
      { href: "/admin/communications/automations", label: "Automated emails", icon: "plug", permission: "comms.templates" },
    ],
  },
  {
    label: "Finance",
    links: [
      { href: "/admin/reports", label: "Reports & analytics", icon: "chart", permission: "reports.view" },
      { href: "/admin/payments", label: "Payments & reconciliation", icon: "wallet", permission: "donations.reconcile" },
    ],
  },
  {
    label: "System",
    links: [
      { href: "/admin/users", label: "Users & roles", icon: "users", permission: "users.manage" },
      { href: "/admin/payments/settings", label: "Integrations", icon: "plug", permission: "payments.manage" },
      { href: "/admin/audit", label: "Security & audit log", icon: "history", permission: "audit.view" },
    ],
  },
];
