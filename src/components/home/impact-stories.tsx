import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/link";
import { ArrowUpRight, CalendarDays, Clock } from "lucide-react";
import type { StoriesContent } from "@/lib/content/home-schema";
import type { Story } from "@/types/content";
import { Eyebrow, SampleBadge, SplitLines } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";
import { getDictionary } from "@/i18n/server";

/** CMS articles have their own page; the original stories point at the impact report. */
const storyHref = (s: Story & { body?: string }) => (s.body ? `/news/${s.slug}` : `/impact#${s.slug}`);

export async function ImpactStories({ content, stories: all }: { content: StoriesContent; stories: (Story & { body?: string })[] }) {
  const t = await getDictionary();
  const stories = all.slice(0, Math.max(1, content.count || 3));
  const [feature, ...rest] = stories;
  if (!feature) return null;
  const unverified = stories.some((s) => !s.verified);

  return (
    <section aria-labelledby="stories-title" className="bg-ivory-50 py-[var(--spacing-section)] text-ink-950">
      <div className="container-site">
        <div className="mb-14 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow tone="green">{content.eyebrow}</Eyebrow>
            <h2 id="stories-title" data-reveal="lines" className="mt-6 font-display text-display-md">
              <SplitLines lines={content.title} italicLast accent="green" />
            </h2>
          </div>
          <div data-reveal className="flex flex-col items-start gap-5 lg:items-end">
            {unverified && <SampleBadge tone="light">{t.home.stories.sample}</SampleBadge>}
            <ButtonLink href="/news" variant="ghost-dark" size="sm">
              {t.home.stories.all}
            </ButtonLink>
          </div>
        </div>

        <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Feature story */}
          <article className="group relative lg:col-span-7">
            <div data-reveal="image" className="relative isolate aspect-[4/3] overflow-hidden rounded-photo">
              <Photo
                image={feature.image}
                alt={feature.image.alt}
                fill
                sizes="(min-width: 1024px) 55vw, 100vw"
                className="object-cover transition-transform duration-[1400ms] ease-out-expo group-hover:scale-105"
              />
            </div>
            <div data-reveal className="mt-7 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <p className="eyebrow text-green-700">{feature.category}</p>
                <h3 className="mt-3 font-display text-[clamp(2rem,1.5rem+1.8vw,3.25rem)] leading-[1.02]">
                  <Link href={storyHref(feature)} className="after:absolute after:inset-0 after:content-['']">
                    {feature.title}
                  </Link>
                </h3>
                <p className="mt-4 max-w-xl leading-relaxed text-ink-700">{feature.excerpt}</p>
              </div>
              <span className="flex items-center gap-2 text-sm text-ink-500">
                {feature.date ? (
                  <>
                    <CalendarDays aria-hidden="true" className="size-4" /> {feature.date}
                  </>
                ) : (
                  <>
                    <Clock aria-hidden="true" className="size-4" /> {t.common.minRead(feature.readingMinutes)}
                  </>
                )}
              </span>
            </div>
          </article>

          {/* Secondary stories */}
          <ol className="flex flex-col divide-y divide-ink-950/10 border-y border-ink-950/10 lg:col-span-5">
            {rest.map((story, i) => (
              <li key={story.slug} data-reveal data-reveal-delay={i * 90}>
                <article className="group relative grid grid-cols-[7.5rem_1fr] gap-5 py-6 sm:grid-cols-[10rem_1fr]">
                  <div data-reveal="image" className="relative isolate aspect-[4/5] overflow-hidden rounded-photo-sm">
                    <Photo
                      image={story.image}
                      alt={story.image.alt}
                      fill
                      sizes="10rem"
                      className="object-cover transition-transform duration-1000 ease-out-expo group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-col">
                    <p className="eyebrow text-green-700">{story.category}</p>
                    <h3 className="mt-2 font-display text-2xl leading-tight sm:text-[1.75rem]">
                      <Link href={storyHref(story)} className="after:absolute after:inset-0 after:content-['']">
                        {story.title}
                      </Link>
                    </h3>
                    <p className="mt-2 hidden text-sm leading-relaxed text-ink-700 sm:block">{story.excerpt}</p>
                    <span className="mt-auto flex items-center gap-2 pt-3 text-sm font-medium text-ink-950">
                      {t.home.stories.read}
                      <ArrowUpRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
