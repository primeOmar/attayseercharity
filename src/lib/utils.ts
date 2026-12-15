import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CurrencyCode } from "@/types/content";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const currencyLocale: Record<CurrencyCode, string> = {
  KES: "en-KE",
  USD: "en-US",
  EUR: "en-IE",
  GBP: "en-GB",
};

export function formatCurrency(amount: number, currency: CurrencyCode, compact = false) {
  return new Intl.NumberFormat(currencyLocale[currency], {
    style: "currency",
    currency,
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? "compact" : "standard",
  }).format(amount);
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-KE").format(value);
}

export function percentOf(raised: number, goal: number) {
  if (goal <= 0) return 0;
  return Math.min(100, Math.round((raised / goal) * 100));
}

export function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** wa.me link from a phone number in any format, or "" if it has too few digits. */
export function whatsappHref(phone: string | null | undefined) {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 9 ? `https://wa.me/${digits}` : "";
}

/** Only a strict #rgb / #rrggbb hex survives (values go into a style attribute). */
export function hexColor(value: unknown) {
  return typeof value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()) ? value.trim() : "";
}

/** URL-safe slug: lowercase ASCII words joined by hyphens. */
export function slugify(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
