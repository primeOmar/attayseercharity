import "server-only";
import { headers } from "next/headers";

/** Absolute origin for links in emails: the production URL, else the request host. */
export async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL && process.env.VERCEL_ENV === "production") return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host"))?.split(",")[0].trim();
  if (!host) return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https"}://${host}`;
}
