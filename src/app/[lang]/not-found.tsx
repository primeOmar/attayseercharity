import type { Metadata } from "next";
import { Link } from "@/i18n/link";
import { ButtonLink } from "@/components/ui/button";
import { getNavigation } from "@/lib/content/store";
import { getDictionary } from "@/i18n/server";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default async function NotFound() {
  const [t, nav] = await Promise.all([getDictionary(), getNavigation()]);
  return (
    <section className="flex min-h-[85svh] items-center bg-ink-950 pt-32 pb-20">
      <title>{t.notFound.title}</title>
      <div className="container-site">
        <p className="eyebrow text-gold-400">{t.notFound.code}</p>
        <h1 className="mt-6 font-display text-display-lg text-ivory-50">
          {t.notFound.heading} <span className="text-gold-400 italic">{t.notFound.headingAccent}</span>
        </h1>
        <p className="mt-6 max-w-lg text-lg text-ivory-100/80">{t.notFound.body}</p>
        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
          {nav.main.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="border-b border-ivory-100/30 pb-1 text-ivory-50 hover:border-gold-400 hover:text-gold-400">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-12 flex flex-wrap gap-3">
          <ButtonLink href="/">{t.notFound.home}</ButtonLink>
          <ButtonLink href="/donate" variant="outline" arrow={false}>
            {t.common.donate}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
