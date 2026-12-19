import { Link } from "@/i18n/link";
import { cacheLife, cacheTag } from "next/cache";
import { CalendarDays, MapPin } from "lucide-react";
import { Photo } from "@/components/ui/photo";
import { builtInMetadata, getRoute, PageIntro } from "@/lib/page-route";
import { PageCta, PageHeader, PageSection } from "@/components/layout/page-shell";
import { getEvents, type PublicEvent } from "@/lib/content/public";
import { entriesTag } from "@/lib/content/store";
import { formatEventDate, nowMs } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getDictionary, getLocale } from "@/i18n/server";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export const generateMetadata = () => builtInMetadata("events");

export default async function EventsPage() {
  const route = await getRoute("events");
  return (
    <>
      <PageHeader eyebrow={route.eyebrow} title={route.title} description={route.description} path={route.path} image={route.image} />
      <PageIntro html={route.intro} />
      <EventLists />
      <PageCta />
    </>
  );
}

/** Upcoming vs past depends on the time, so the split is cached hourly. */
async function EventLists() {
  "use cache";
  cacheLife("hours");
  cacheTag(entriesTag("events"));
  const [events, t, locale] = await Promise.all([getEvents(), getDictionary(), getLocale()]);
  const now = nowMs();
  const ended = (e: PublicEvent) => Date.parse(e.endsAt ?? e.startsAt) < now || e.eventStatus === "completed";
  const upcoming = events.filter((e) => !ended(e));
  const past = events.filter(ended).reverse();

  return (
    <>
      <PageSection eyebrow={t.events.upcoming} tone="light">
        {upcoming.length ? (
          <EventGrid events={upcoming} t={t} locale={locale} />
        ) : (
          <p className="max-w-xl text-lg text-ink-700">
            {t.events.none}
          </p>
        )}
      </PageSection>
      {past.length > 0 && (
        <PageSection eyebrow={t.events.past} tone="warm">
          <EventGrid events={past} muted t={t} locale={locale} />
        </PageSection>
      )}
    </>
  );
}

function EventGrid({ events, muted = false, t, locale }: { events: PublicEvent[]; muted?: boolean; t: Dictionary; locale: Locale }) {
  return (
    <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((e) => (
        <li key={e.slug} data-reveal>
          <article className={cn("group relative flex h-full flex-col", muted && "opacity-85")}>
            {e.image && (
              <div className="relative isolate aspect-[4/3] overflow-hidden rounded-photo">
                <Photo image={e.image} alt={e.image.alt} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" className="object-cover transition-transform duration-1000 ease-out-expo group-hover:scale-105" />
              </div>
            )}
            <p className="eyebrow mt-6 text-green-700">
              {t.events.types[e.eventType] ?? t.events.event}
              {e.eventStatus === "postponed" && <span className="ms-2 text-red-600">{t.events.postponed}</span>}
              {e.eventStatus === "cancelled" && <span className="ms-2 text-red-600">{t.events.cancelled}</span>}
            </p>
            <h2 className="mt-3 font-display text-3xl leading-tight">
              <Link href={`/events/${e.slug}`} className="after:absolute after:inset-0 after:content-['']">
                {e.title}
              </Link>
            </h2>
            <p className="mt-3 leading-relaxed text-ink-700">{e.summary}</p>
            <div className="mt-auto space-y-1.5 pt-6 text-sm text-ink-500">
              <p className="flex items-start gap-2">
                <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> {formatEventDate(e.startsAt, e.endsAt, locale)}
              </p>
              <p className="flex items-start gap-2">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> {e.location}
              </p>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
