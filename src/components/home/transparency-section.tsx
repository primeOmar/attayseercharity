import { FileText } from "lucide-react";
import type { TransparencyContent } from "@/lib/content/home-schema";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/primitives";
import { pad2 } from "@/lib/utils";
import { getDictionary } from "@/i18n/server";

export async function TransparencySection({ content: transparency }: { content: TransparencyContent }) {
  const t = await getDictionary();
  return (
    <section aria-labelledby="transparency-title" className="bg-wash-green py-[var(--spacing-section)] text-ink-950">
      <div className="container-site grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Eyebrow tone="red">{transparency.eyebrow}</Eyebrow>
          <h2 id="transparency-title" data-reveal className="mt-6 font-display text-display-md">
            {transparency.title}
          </h2>
          <p data-reveal className="mt-8 max-w-md text-lg leading-relaxed text-ink-700">
            {transparency.body}
          </p>

        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <ol className="grid gap-x-10 sm:grid-cols-2">
            {transparency.commitments.map((c, i) => (
              <li key={c.title} data-reveal data-reveal-delay={i * 80} className="border-t border-ink-950/15 py-7">
                <span className="eyebrow text-red-600 tabular-nums">{pad2(i + 1)}</span>
                <h3 className="mt-3 font-display text-[1.9rem] leading-tight">{c.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-700">{c.body}</p>
              </li>
            ))}
          </ol>

          <div data-reveal className="mt-10 rounded-photo bg-ivory-50 p-6 sm:p-8">
            <h3 className="eyebrow text-ink-500">{t.home.transparency.reports}</h3>
            <ul className="mt-4 divide-y divide-ink-950/10">
              {transparency.reports.map((r) => (
                <li key={r.title} className="flex items-center gap-4 py-4">
                  <FileText aria-hidden="true" className="size-5 shrink-0 text-ink-500" />
                  <span className="flex-1">
                    <span className="block font-medium">{r.title}</span>
                    <span className="text-sm text-ink-500">{r.period}</span>
                  </span>
                  {r.file?.src ? (
                    <a href={r.file.src} className="text-sm font-medium underline underline-offset-4">
                      {t.common.download}
                    </a>
                  ) : (
                    <span className="rounded-pill bg-ink-950/5 px-3 py-1 text-xs font-medium text-ink-700">{t.common.comingSoon}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <ButtonLink href="/transparency" variant="solid-dark" className="mt-10">
            {t.home.transparency.hub}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
