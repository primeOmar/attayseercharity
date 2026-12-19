import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { getEvents } from "@/lib/content/public";
import { entryMetadata, getRoute, PLACEHOLDER_SLUG } from "@/lib/page-route";
import { getDictionary, getLocale } from "@/i18n/server";
import { localizeHref } from "@/i18n/config";
import { absoluteUrl, JsonLd } from "@/lib/seo";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { RichText } from "@/components/ui/rich-text";
import { formatEventDate } from "@/lib/dates";
import { RegisterForm } from "../register-form";

export async function generateStaticParams() {
  const list = await getEvents();
  return list.length ? list.map((e) => ({ slug: e.slug })) : [{ slug: PLACEHOLDER_SLUG }];
}

async function find(slug: string) {
  return (await getEvents()).find((e) => e.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/[lang]/events/[slug]">): Promise<Metadata> {
  const e = await find((await params).slug);
  if (!e) return {};
  return entryMetadata(e.seo, { title: e.title, description: e.summary, path: `/events/${e.slug}`, image: e.image, locale: await getLocale() });
}

export default async function EventPage({ params }: PageProps<"/[lang]/events/[slug]">) {
  const e = await find((await params).slug);
  if (!e) notFound();
  const path = `/events/${e.slug}`;
  const open = e.registrationEnabled && e.eventStatus !== "cancelled" && e.eventStatus !== "completed";
  const [t, list, locale] = await Promise.all([getDictionary(), getRoute("events"), getLocale()]);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Event",
          name: e.title,
          description: e.summary,
          startDate: e.startsAt,
          ...(e.endsAt ? { endDate: e.endsAt } : {}),
          eventStatus: `https://schema.org/Event${e.eventStatus === "cancelled" ? "Cancelled" : e.eventStatus === "postponed" ? "Postponed" : "Scheduled"}`,
          location: { "@type": "Place", name: e.location, address: e.location },
          ...(e.image ? { image: absoluteUrl(e.image.src) } : {}),
          url: absoluteUrl(localizeHref(path, locale)),
          inLanguage: locale,
        }}
      />
      <PageHeader
        eyebrow={t.events.event}
        title={e.title}
        description={e.summary}
        path={path}
        image={e.image ?? undefined}
        crumbs={[
          { name: t.common.home, path: "/" },
          { name: list.eyebrow, path: list.path },
          { name: e.title, path },
        ]}
      />
      <PageSection tone="light">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="min-w-0 lg:col-span-7">
            <ul className="mb-10 space-y-3 text-lg">
              <li className="flex items-start gap-3">
                <CalendarDays aria-hidden="true" className="mt-1 size-5 shrink-0 text-green-700" /> {formatEventDate(e.startsAt, e.endsAt, locale)}
              </li>
              <li className="flex items-start gap-3">
                <MapPin aria-hidden="true" className="mt-1 size-5 shrink-0 text-green-700" /> {e.location}
              </li>
              {e.capacity && (
                <li className="flex items-start gap-3">
                  <Users aria-hidden="true" className="mt-1 size-5 shrink-0 text-green-700" /> {t.events.limited(e.capacity)}
                </li>
              )}
            </ul>
            {e.eventStatus === "cancelled" && <p className="mb-8 rounded-lg bg-red-600/10 p-4 font-medium text-red-700">{t.events.cancelledNotice}</p>}
            {e.eventStatus === "postponed" && <p className="mb-8 rounded-lg bg-gold-500/15 p-4 font-medium text-gold-800">{t.events.postponedNotice}</p>}
            <RichText html={e.body} />
          </div>
          <aside className="lg:col-span-5">
            <div className="rounded-photo border border-ink-950/10 bg-white p-7 lg:sticky lg:top-28">
              <h2 className="font-display text-3xl">{open ? t.events.register : t.events.registration}</h2>
              {e.registrationInfo && <p className="mt-3 text-ink-700">{e.registrationInfo}</p>}
              <div className="mt-6">
                {open ? <RegisterForm slug={e.slug} /> : <p className="text-ink-700">{t.events.closedNotice}</p>}
              </div>
            </div>
          </aside>
        </div>
      </PageSection>
      <PageCta />
    </>
  );
}
