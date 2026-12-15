"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Bell,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  ExternalLink,
  HelpCircle,
  LogOut,
  Menu,
  Plus,
  Search,
  UserRound,
  X,
} from "lucide-react";
import { ADMIN_NAV } from "@/lib/admin/nav";
import { ROLE_LABELS, type Permission, type Role } from "@/lib/admin/permissions";
import { cn } from "@/lib/utils";
import { ICONS } from "./icons";

export interface ShellStaff {
  name: string;
  email: string;
  role: Role;
  permissions: readonly Permission[];
}

export interface ShellAlert {
  href: string;
  label: string;
  count: number;
  tone: "red" | "gold" | "blue";
}

const STORE_KEY = "atd-admin-nav";

function readPrefs(): { collapsed: boolean; closed: string[] } {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}");
    return { collapsed: Boolean(v.collapsed), closed: Array.isArray(v.closed) ? v.closed : [] };
  } catch {
    return { collapsed: false, closed: [] };
  }
}
function writePrefs(p: { collapsed: boolean; closed: string[] }) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(p));
  } catch {
    /* private mode */
  }
}

/** The admin frame: collapsible sidebar (drawer on mobile) + top bar. */
export function AdminShell({
  staff,
  alerts,
  signOutAction,
  children,
}: {
  staff: ShellStaff;
  alerts: ShellAlert[];
  signOutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "/admin";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [closed, setClosed] = useState<string[]>([]);

  useEffect(() => {
    const p = readPrefs();
    setCollapsed(p.collapsed);
    setClosed(p.closed);
  }, []);

  // Close the mobile drawer on navigation.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    writePrefs({ collapsed: next, closed });
  };
  const toggleGroup = (label: string) => {
    const next = closed.includes(label) ? closed.filter((l) => l !== label) : [...closed, label];
    setClosed(next);
    writePrefs({ collapsed, closed: next });
  };

  const groups = ADMIN_NAV.map((g) => ({ ...g, links: g.links.filter((l) => staff.permissions.includes(l.permission)) })).filter(
    (g) => g.links.length,
  );
  // Most specific match wins, so /admin/website/pages doesn't also light up /admin/website.
  const allHrefs = groups.flatMap((g) => g.links.map((l) => l.href));
  const activeHref = allHrefs
    .filter((h) => pathname === h || (h !== "/admin" && pathname.startsWith(`${h}/`)))
    .sort((a, b) => b.length - a.length)[0];

  const nav = (compact: boolean) => (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-4">
      {groups.map((g) => {
        const isClosed = !compact && closed.includes(g.label) && !g.links.some((l) => l.href === activeHref);
        return (
          <div key={g.label} className="mb-3">
            {!compact && (
              <button
                type="button"
                onClick={() => toggleGroup(g.label)}
                aria-expanded={!isClosed}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[0.7rem] font-semibold tracking-[0.08em] text-stone-400 uppercase hover:text-stone-200"
              >
                {g.label}
                <ChevronDown aria-hidden="true" className={cn("size-3.5 transition-transform", isClosed && "-rotate-90")} />
              </button>
            )}
            {!isClosed && (
              <ul className="mt-0.5 space-y-0.5">
                {g.links.map((l) => {
                  const Icon = ICONS[l.icon];
                  const active = l.href === activeHref;
                  return (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        aria-current={active ? "page" : undefined}
                        title={compact ? l.label : undefined}
                        className={cn(
                          "group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                          compact && "justify-center px-0",
                          active ? "bg-white/10 text-white" : "text-stone-300 hover:bg-white/5 hover:text-white",
                        )}
                      >
                        <Icon aria-hidden="true" className={cn("size-[1.05rem] shrink-0", active ? "text-gold-400" : "text-stone-400 group-hover:text-stone-200")} />
                        {!compact && <span className="truncate">{l.label}</span>}
                        {compact && <span className="sr-only">{l.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );

  const brand = (compact: boolean) => (
    <div className={cn("flex h-14 shrink-0 items-center gap-2.5 border-b border-white/10 px-4", compact && "justify-center px-0")}>
      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-gold-metal font-display text-lg text-stone-950">
        A
      </span>
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-semibold text-white">Attayseer</span>
          <span className="block text-[0.7rem] text-stone-400">Administration</span>
        </span>
      )}
    </div>
  );

  return (
    <div className="admin-shell min-h-[100svh] bg-stone-100/70 text-stone-900">
      <a href="#admin-main" className="fixed top-2 left-2 z-[80] -translate-y-20 rounded-lg bg-gold-500 px-4 py-2 text-sm font-medium text-stone-950 focus:translate-y-0">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        data-surface="dark"
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col bg-stone-950 transition-[width] duration-200 lg:flex print:!hidden",
          collapsed ? "w-[4.25rem]" : "w-64",
        )}
      >
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-brand-stripe" />
        {brand(collapsed)}
        {nav(collapsed)}
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex h-11 shrink-0 items-center justify-center gap-2 border-t border-white/10 text-sm text-stone-400 hover:text-white"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight aria-hidden="true" className="size-4" /> : <ChevronsLeft aria-hidden="true" className="size-4" />}
          {!collapsed && "Collapse"}
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button type="button" aria-label="Close menu" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-stone-950/50" />
          <aside data-surface="dark" className="relative flex h-full w-[min(18rem,85vw)] flex-col bg-stone-950">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-brand-stripe" />
            <div className="flex items-center justify-between pr-2">
              {brand(false)}
              <button type="button" onClick={() => setMobileOpen(false)} className="grid size-10 place-items-center rounded-lg text-stone-300 hover:bg-white/10" aria-label="Close menu">
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            {nav(false)}
          </aside>
        </div>
      )}

      <div
        style={{ "--admin-sidebar": collapsed ? "4.25rem" : "16rem" } as CSSProperties}
        className={cn("flex min-h-[100svh] min-w-0 flex-col transition-[padding] duration-200", collapsed ? "lg:pl-[4.25rem]" : "lg:pl-64", "print:!pl-0")}
      >
        <TopBar staff={staff} alerts={alerts} signOutAction={signOutAction} onMenu={() => setMobileOpen(true)} />
        <main id="admin-main" tabIndex={-1} className="mx-auto w-full max-w-[90rem] min-w-0 flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

const QUICK_ACTIONS: { href: string; label: string; permission: Permission }[] = [
  { href: "/admin/campaigns/edit", label: "New campaign", permission: "campaigns.manage" },
  { href: "/admin/news/edit", label: "New article", permission: "content.edit" },
  { href: "/admin/events/edit", label: "New event", permission: "events.manage" },
  { href: "/admin/pages/edit", label: "New page", permission: "content.edit" },
  { href: "/admin/media", label: "Upload media", permission: "media.manage" },
  { href: "/admin/communications", label: "Send an email", permission: "comms.send" },
  { href: "/admin/payments", label: "Sync donations", permission: "donations.reconcile" },
];

function TopBar({
  staff,
  alerts,
  signOutAction,
  onMenu,
}: {
  staff: ShellStaff;
  alerts: ShellAlert[];
  signOutAction: () => Promise<void>;
  onMenu: () => void;
}) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const totalAlerts = alerts.reduce((n, a) => n + a.count, 0);
  const actions = QUICK_ACTIONS.filter((a) => staff.permissions.includes(a.permission));

  // "/" focuses global search, like most admin tools.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !/input|textarea|select/i.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-14 print:hidden shrink-0 items-center gap-2 border-b border-stone-200 bg-white/90 px-3 backdrop-blur sm:gap-3 sm:px-5">
      <button type="button" onClick={onMenu} className="grid size-9 place-items-center rounded-lg text-stone-600 hover:bg-stone-100 lg:hidden" aria-label="Open menu">
        <Menu aria-hidden="true" className="size-5" />
      </button>

      <form
        role="search"
        className="relative min-w-0 flex-1 sm:max-w-md"
        onSubmit={(e) => {
          e.preventDefault();
          const q = searchRef.current?.value.trim();
          if (q) router.push(`/admin/search?q=${encodeURIComponent(q)}`);
        }}
      >
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" />
        <label htmlFor="admin-search" className="sr-only">
          Search donors, donations, campaigns and content
        </label>
        <input
          ref={searchRef}
          id="admin-search"
          type="search"
          placeholder="Search everything…"
          className="h-9 w-full rounded-lg border border-stone-200 bg-stone-50 pr-10 pl-9 text-sm placeholder:text-stone-400 focus:border-stone-400 focus:bg-white focus:outline-none"
        />
        <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-stone-200 bg-white px-1.5 text-[0.7rem] text-stone-400 sm:block">
          /
        </kbd>
      </form>

      <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
        {actions.length > 0 && (
          <Menu_ label="Quick actions" trigger={<><Plus aria-hidden="true" className="size-4" /><span className="hidden md:inline">New</span></>} triggerClass="h-9 gap-1.5 rounded-lg bg-stone-900 px-2.5 text-sm font-medium text-white hover:bg-stone-800 sm:px-3">
            {actions.map((a) => (
              <MenuLink key={a.href} href={a.href}>
                {a.label}
              </MenuLink>
            ))}
          </Menu_>
        )}

        <Menu_
          label={`Notifications${totalAlerts ? ` (${totalAlerts})` : ""}`}
          trigger={
            <span className="relative">
              <Bell aria-hidden="true" className="size-[1.15rem]" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1.5 -right-1.5 grid min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[0.625rem] font-semibold text-white">
                  {totalAlerts > 99 ? "99+" : totalAlerts}
                </span>
              )}
            </span>
          }
          triggerClass="size-9 rounded-lg text-stone-600 hover:bg-stone-100"
          wide
        >
          <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-stone-500 uppercase">Needs attention</p>
          {alerts.filter((a) => a.count).length === 0 && <p className="px-3 py-3 text-sm text-stone-500">You’re all caught up.</p>}
          {alerts
            .filter((a) => a.count)
            .map((a) => (
              <MenuLink key={a.href} href={a.href}>
                <span className={cn("size-2 shrink-0 rounded-full", a.tone === "red" ? "bg-red-600" : a.tone === "gold" ? "bg-gold-500" : "bg-sky-600")} />
                <span className="flex-1">{a.label}</span>
                <span className="font-semibold tabular-nums">{a.count}</span>
              </MenuLink>
            ))}
        </Menu_>

        {/* Full request: the route handler sets the preview cookie and redirects. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          href="/api/preview?enable=1&to=/"
          className="hidden size-9 place-items-center rounded-lg text-stone-600 hover:bg-stone-100 sm:grid"
          title="Preview drafts on the website"
          aria-label="Preview drafts on the website"
        >
          <Eye aria-hidden="true" className="size-[1.15rem]" />
        </a>
        <a href="/" target="_blank" rel="noopener" className="hidden size-9 place-items-center rounded-lg text-stone-600 hover:bg-stone-100 sm:grid" title="View public website" aria-label="View public website">
          <ExternalLink aria-hidden="true" className="size-[1.1rem]" />
        </a>

        <Menu_
          label="Account"
          trigger={
            <span className="grid size-8 place-items-center rounded-full bg-green-700 text-sm font-semibold text-white">
              {staff.name.slice(0, 1).toUpperCase()}
            </span>
          }
          triggerClass="rounded-full p-0.5 hover:bg-stone-100"
          wide
        >
          <div className="border-b border-stone-100 px-3 py-2.5">
            <p className="truncate text-sm font-semibold">{staff.name}</p>
            <p className="truncate text-xs text-stone-500">{staff.email}</p>
            <p className="mt-1 text-xs font-medium text-green-700">{ROLE_LABELS[staff.role]}</p>
          </div>
          <MenuLink href="/account/profile">
            <UserRound aria-hidden="true" className="size-4 text-stone-400" /> Profile settings
          </MenuLink>
          <MenuLink href="/admin/help">
            <HelpCircle aria-hidden="true" className="size-4 text-stone-400" /> Help & support
          </MenuLink>
          <MenuLink href="/" external>
            <ExternalLink aria-hidden="true" className="size-4 text-stone-400" /> View website
          </MenuLink>
          <form action={signOutAction} className="border-t border-stone-100">
            <button type="submit" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-red-700 hover:bg-red-50">
              <LogOut aria-hidden="true" className="size-4" /> Sign out
            </button>
          </form>
        </Menu_>
      </div>
    </header>
  );
}

/** Small accessible dropdown (closes on outside click / Escape). */
function Menu_({
  label,
  trigger,
  triggerClass,
  children,
  wide,
}: {
  label: string;
  trigger: ReactNode;
  triggerClass: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative" onClickCapture={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={label} onClick={() => setOpen((o) => !o)} className={cn("inline-flex items-center justify-center", triggerClass)}>
        {trigger}
      </button>
      {open && (
        <div role="menu" className={cn("absolute right-0 z-50 mt-2 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-xl", wide ? "w-72" : "w-52")}>
          {children}
        </div>
      )}
    </div>
  );
}

function MenuLink({ href, children, external }: { href: string; children: ReactNode; external?: boolean }) {
  const cls = "flex items-center gap-2 px-3 py-2 text-sm text-stone-700 hover:bg-stone-50 hover:text-stone-900";
  return external ? (
    <a role="menuitem" href={href} target="_blank" rel="noopener" className={cls}>
      {children}
    </a>
  ) : (
    <Link role="menuitem" href={href} className={cls}>
      {children}
    </Link>
  );
}
