import type { Metadata } from "next";
import { getDictionary, getLocale } from "@/i18n/server";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/[lang]/(site)/login/actions";
import { AccountNav, AccountNavList } from "./account-nav";
import { AdminLink } from "./parts";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await getDictionary()).account;
  return {
    title: { template: `%s · ${t.title}`, default: t.title },
    robots: { index: false, follow: false },
  };
}

/**
 * Donor panel shell. Static (prerendered) — only the page content and the
 * admin link read the session, each behind its own <Suspense>.
 */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const [dict, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = dict.account;
  return (
    <div className="min-h-[100svh] bg-ivory-50 pt-24 pb-[var(--spacing-section)] text-ink-950 sm:pt-28">
      <div className="container-site grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-14">
        <aside className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow mb-4 hidden text-ink-500 lg:block">{t.yourAccount}</p>
          <Suspense fallback={<AccountNavList path={null} />}>
            <AccountNav />
          </Suspense>
          <div className="mt-4 hidden border-t border-ink-950/10 pt-4 lg:block">
            <Suspense fallback={null}>
              <AdminLink />
            </Suspense>
            <form action={signOut}>
              <input type="hidden" name="locale" value={locale} />
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-md px-4 py-2.5 text-sm font-medium text-ink-500 transition-colors hover:bg-ink-950/5 hover:text-red-700"
              >
                <LogOut aria-hidden="true" className="size-4" />
                {t.signOut}
              </button>
            </form>
          </div>
        </aside>
        <div className="min-w-0">
          {children}
          {/* Sign out on phones (the sidebar footer is desktop-only). */}
          <form action={signOut} className="mt-16 border-t border-ink-950/10 pt-6 lg:hidden">
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="flex items-center gap-2 text-sm font-medium text-ink-500 hover:text-red-700">
              <LogOut aria-hidden="true" className="size-4" />
              {t.signOut}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
