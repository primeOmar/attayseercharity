import { intlLocale, type Locale } from "@/i18n/config";

/** Dates are shown in Kenya time, where the foundation's events take place. */
const TZ = "Africa/Nairobi";

export function formatEventDate(startIso: string, endIso?: string | null, locale: Locale = "en") {
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return "";
  const tag = intlLocale[locale];
  const day = (d: Date) => d.toLocaleDateString(tag, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
  const time = (d: Date) => d.toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  if (!endIso) return `${day(start)}, ${time(start)}`;
  const end = new Date(endIso);
  if (Number.isNaN(end.getTime())) return `${day(start)}, ${time(start)}`;
  return day(start) === day(end) ? `${day(start)}, ${time(start)}–${time(end)}` : `${day(start)} – ${day(end)}`;
}

export function formatShortDate(iso: string | null | undefined, locale: Locale = "en") {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(intlLocale[locale], { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
}

export function formatDateTime(iso: string | null | undefined, locale: Locale = "en") {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString(intlLocale[locale], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ });
}

/** Current time in ms. A function (not inline Date.now) so server components read clearly as request-time. */
export const nowMs = () => Date.now();

/** ISO timestamp `days` days ago (fractions allowed, e.g. 1/24 = one hour). */
export const daysAgoIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
