"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderHeart, Gauge, ReceiptText, Repeat, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

export const accountNav = [
  { href: "/account", label: "Overview", Icon: Gauge },
  { href: "/account/gifts", label: "Donations & receipts", Icon: ReceiptText },
  { href: "/account/monthly", label: "Monthly giving", Icon: Repeat },
  { href: "/account/projects", label: "Projects", Icon: FolderHeart },
  { href: "/account/profile", label: "Profile & emails", Icon: UserRound },
] as const;

/** Sidebar on desktop, horizontally scrollable tabs on phones. */
export function AccountNav() {
  return <AccountNavList path={usePathname()} />;
}

/**
 * Same menu without the active highlight — the Suspense fallback, since
 * usePathname() is request data on dynamic routes (e.g. a receipt page).
 */
export function AccountNavList({ path }: { path: string | null }) {
  return (
    <nav aria-label="Donor account" className="-mx-[var(--spacing-gutter)] overflow-x-auto px-[var(--spacing-gutter)] lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-2 lg:flex-col lg:gap-1">
        {accountNav.map(({ href, label, Icon }) => {
          const active = path != null && (href === "/account" ? path === href : path.startsWith(href));
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-pill px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors lg:rounded-md",
                  active ? "bg-ink-950 text-ivory-50" : "text-ink-700 hover:bg-ink-950/5 hover:text-ink-950",
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
