import type { HeadingContent } from "@/lib/content/home-schema";
import type { Cause } from "@/types/content";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow, SplitLines } from "@/components/ui/primitives";
import { StackedCauses } from "./stacked-causes";
import { getDictionary } from "@/i18n/server";

export async function CausesSection({ content, programmes }: { content: HeadingContent; programmes: Cause[] }) {
  const t = await getDictionary();
  const active = programmes;
  return (
    <section aria-labelledby="causes-title" className="bg-ivory-50 py-[var(--spacing-section)] text-ink-950">
      <div className="container-site">
        <div className="mb-14 flex flex-col gap-8 lg:mb-20 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow tone="green">{content.eyebrow}</Eyebrow>
            <h2 id="causes-title" data-reveal="lines" className="mt-6 font-display text-display-md">
              <SplitLines lines={content.title} italicLast accent="green" />
            </h2>
          </div>
          <div data-reveal className="max-w-sm">
            {content.body && <p className="text-ink-700">{content.body}</p>}
            <ButtonLink href="/causes" variant="ghost-dark" size="sm" className="mt-6">
              {t.home.programmes.all}
            </ButtonLink>
          </div>
        </div>
        <StackedCauses causes={active} />
      </div>
    </section>
  );
}
