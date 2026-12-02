import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: { template: "%s · Admin", default: "Admin" },
  robots: { index: false, follow: false },
};

/** Admin shell (static). Every page checks the admin role behind <Suspense>. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-[100svh] bg-ivory-50 pt-24 pb-[var(--spacing-section)] text-ink-950 sm:pt-28">
      <div className="container-site">
        <Link href="/account" className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-ink-700 hover:text-green-700">
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to my account
        </Link>
        {children}
      </div>
    </div>
  );
}
