import { Photo } from "@/components/ui/photo";
import { Quote } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow, SplitLines } from "@/components/ui/primitives";
import { RichText } from "@/components/ui/rich-text";
import { NewsletterForm } from "@/components/forms/newsletter-form";
import type { BannerContent, HeadingContent, NewsletterContent } from "@/lib/content/home-schema";
import type { Partner, Testimonial } from "@/lib/content/public";
import { cn } from "@/lib/utils";
import { getDictionary } from "@/i18n/server";

/** Homepage sections added by the CMS (testimonials, partners, newsletter, free blocks). */

export function TestimonialsSection({ content, items }: { content: HeadingContent; items: Testimonial[] }) {
  const shown = (items.some((t) => t.featured) ? items.filter((t) => t.featured) : items).slice(0, 6);
  if (!shown.length) return null;
  return (
    <section aria-labelledby="testimonials-title" className="bg-ivory-100 py-[var(--spacing-section)] text-ink-950">
      <div className="container-site">
        <Eyebrow tone="red">{content.eyebrow}</Eyebrow>
        <h2 id="testimonials-title" data-reveal="lines" className="mt-6 max-w-3xl font-display text-display-md">
          <SplitLines lines={content.title} italicLast accent="green" />
        </h2>
        <ul className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((t, i) => (
            <li key={t.id} data-reveal data-reveal-delay={i * 90} className="flex min-w-0 flex-col rounded-photo bg-white p-8 shadow-[0_20px_50px_-35px_rgb(11_10_8/0.35)]">
              <Quote aria-hidden="true" className="size-7 text-gold-600" />
              <blockquote className="mt-5 flex-1 text-lg leading-relaxed text-ink-800">“{t.quote}”</blockquote>
              <figcaption className="mt-8 flex items-center gap-4">
                {t.photo && (
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-full">
                    <Photo image={t.photo} alt="" fill sizes="48px" className="object-cover" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block font-medium">{t.name}</span>
                  {t.role && <span className="block text-sm text-ink-500">{t.role}</span>}
                </span>
              </figcaption>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function PartnersSection({ content, items }: { content: { eyebrow: string; title: string }; items: Partner[] }) {
  const shown = items.some((p) => p.featured) ? items.filter((p) => p.featured) : items;
  if (!shown.length) return null;
  return (
    <section aria-labelledby="partners-title" className="bg-ivory-50 py-[calc(var(--spacing-section)*0.7)] text-ink-950">
      <div className="container-site">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow tone="green">{content.eyebrow}</Eyebrow>
            <h2 id="partners-title" className="mt-5 max-w-2xl font-display text-[clamp(2rem,1.4rem+2vw,3.25rem)] leading-[1.05]">
              {content.title}
            </h2>
          </div>
        </div>
        <ul className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-photo border border-ink-950/10 bg-ink-950/10 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((p) => {
            const inner = p.logo ? (
              <span className="relative block h-14 w-full">
                <Photo image={p.logo} alt={p.name} fill sizes="200px" className="object-contain" />
              </span>
            ) : (
              <span className="text-center font-display text-xl">{p.name}</span>
            );
            return (
              <li key={p.id} className="grid min-h-28 place-items-center bg-white p-6">
                {p.website ? (
                  <a href={p.website} target="_blank" rel="noopener" title={p.name} className="grid w-full place-items-center opacity-80 transition-opacity hover:opacity-100">
                    {inner}
                  </a>
                ) : (
                  inner
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function NewsletterSection({ content }: { content: NewsletterContent }) {
  return (
    <section aria-labelledby="newsletter-title" className="bg-wash-gold py-[calc(var(--spacing-section)*0.6)] text-ink-950">
      <div className="container-site grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          {content.eyebrow && <Eyebrow tone="red">{content.eyebrow}</Eyebrow>}
          <h2 id="newsletter-title" className="mt-5 font-display text-[clamp(2rem,1.4rem+2vw,3.25rem)] leading-[1.05]">
            {content.title}
          </h2>
          {content.body && <p className="mt-4 max-w-xl text-ink-700">{content.body}</p>}
        </div>
        <div className="lg:col-span-5">
          <NewsletterForm tone="light" />
        </div>
      </div>
    </section>
  );
}

export async function BannerSection({ content }: { content: BannerContent }) {
  const t = await getDictionary();
  const dark = content.tone === "dark";
  return (
    <section
      data-surface={dark ? "dark" : "light"}
      className={cn(
        "py-[var(--spacing-section)]",
        dark && "bg-green-950 bg-green-deep text-ivory-50",
        content.tone === "gold" && "bg-wash-gold text-ink-950",
        content.tone === "light" && "bg-ivory-50 text-ink-950",
      )}
    >
      <div className={cn("container-site grid gap-12", content.image && "lg:grid-cols-12 lg:items-center lg:gap-16")}>
        <div className={cn("min-w-0", content.image && "lg:col-span-6")}>
          {content.eyebrow && <Eyebrow tone={dark ? "gold" : "green"}>{content.eyebrow}</Eyebrow>}
          <h2 className="mt-6 font-display text-display-md">{content.title}</h2>
          <RichText html={content.body} tone={dark ? "dark" : "light"} className="mt-8 max-w-2xl" />
          {content.cta?.href && (
            <ButtonLink href={content.cta.href} variant={dark ? "primary" : "solid-dark"} className="mt-10">
              {content.cta.label || t.common.learnMore}
            </ButtonLink>
          )}
        </div>
        {content.image && (
          <div data-reveal="image" className="relative isolate aspect-[4/3] overflow-hidden rounded-photo lg:col-span-6">
            <Photo image={content.image} alt={content.image.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}
