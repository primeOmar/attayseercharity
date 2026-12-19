import type { Metadata } from "next";
import "../globals.css";
import { fontVariables } from "../fonts";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { requireStaff, type Staff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { signOut } from "@/app/[lang]/(site)/login/actions";
import { AdminShell, type ShellAlert } from "@/components/admin/shell";
import { FlashToast } from "@/components/admin/controls";
import { PageSkeleton } from "@/components/admin/ui";

export const metadata: Metadata = {
  title: { template: "%s · Admin", default: "Admin" },
  robots: { index: false, follow: false },
};

/**
 * Admin application frame. The session is checked here (any staff role) and
 * again by every page and server action for its specific permission.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  // The admin is its own root layout (the public site's lives under app/[lang]) and stays in English.
  return (
    <html lang="en" dir="ltr" className={`${fontVariables} antialiased`} suppressHydrationWarning>
      <body>
        <Suspense fallback={<div className="min-h-[100svh] bg-stone-100 p-8"><PageSkeleton /></div>}>
          <AdminFrame>{children}</AdminFrame>
        </Suspense>
        {/* The admin is always request-time: lets metadata (site title etc.) resolve per request too. */}
        <Suspense fallback={null}>
          <RequestTime />
        </Suspense>
      </body>
    </html>
  );
}

async function RequestTime() {
  await connection();
  return null;
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const staff = await requireStaff();
  const alerts = await loadAlerts(staff);
  return (
    <AdminShell
      staff={{ name: staff.name, email: staff.email, role: staff.role, permissions: staff.permissions }}
      alerts={alerts}
      signOutAction={signOut}
    >
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
      <FlashToast />
    </AdminShell>
  );
}

/** Counts for the notification bell — only what this role can act on. */
async function loadAlerts(staff: Staff): Promise<ShellAlert[]> {
  const db = createSupabaseAdmin();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const jobs: Promise<ShellAlert | null>[] = [];
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;

  if (can(staff.role, "volunteers.manage")) {
    jobs.push(
      count(db.from("volunteer_applications").select("id", { count: "exact", head: true }).eq("status", "new")).then((n) => ({
        href: "/admin/volunteers?status=new",
        label: "New volunteer applications",
        count: n,
        tone: "blue" as const,
      })),
    );
  }
  if (can(staff.role, "donations.view")) {
    jobs.push(
      count(db.from("donations").select("id", { count: "exact", head: true }).eq("status", "failed").gte("created_at", weekAgo)).then((n) => ({
        href: "/admin/donations?status=failed",
        label: "Failed payments this week",
        count: n,
        tone: "red" as const,
      })),
    );
    jobs.push(
      count(db.from("donations").select("id", { count: "exact", head: true }).eq("status", "pending").lt("created_at", new Date(Date.now() - 86_400_000).toISOString())).then(
        (n) => ({ href: "/admin/donations?status=pending", label: "Payments pending over a day", count: n, tone: "gold" as const }),
      ),
    );
  }
  if (can(staff.role, "donations.reconcile")) {
    jobs.push(
      count(db.from("webhook_events").select("id", { count: "exact", head: true }).not("error", "is", null).gte("received_at", weekAgo)).then((n) => ({
        href: "/admin/payments#webhooks",
        label: "Webhook errors this week",
        count: n,
        tone: "red" as const,
      })),
    );
  }
  if (can(staff.role, "content.edit")) {
    jobs.push(
      count(db.from("entries").select("id", { count: "exact", head: true }).eq("collection", "testimonials").eq("status", "draft")).then((n) => ({
        href: "/admin/testimonials?status=draft",
        label: "Testimonials awaiting approval",
        count: n,
        tone: "gold" as const,
      })),
    );
  }
  try {
    return (await Promise.all(jobs)).filter((a): a is ShellAlert => Boolean(a));
  } catch {
    return []; // tables not migrated yet — the overview explains setup
  }
}
