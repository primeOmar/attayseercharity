import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, non-expiring unsubscribe tokens: `<profileId>.<list>.<hmac>`.
 * Lets a donor opt out from any email without signing in, while nobody can
 * unsubscribe someone else (the HMAC needs our secret).
 */
export type EmailList = "projects" | "reminders" | "newsletter";

function secret() {
  const s = process.env.EMAIL_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error("EMAIL_LINK_SECRET is not set.");
  return s;
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function unsubscribeToken(profileId: string, list: EmailList) {
  const payload = `${profileId}.${list}`;
  return `${payload}.${sign(payload)}`;
}

/** Newsletter subscribers have no account: the token carries their email instead. */
export function newsletterToken(email: string) {
  const payload = `nl.${Buffer.from(email.toLowerCase()).toString("base64url")}`;
  return `${payload}.${sign(payload)}`;
}

export function readUnsubscribeToken(token: string): { profileId: string | null; email: string | null; list: EmailList } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [a, b, mac] = parts;
  const check = (payload: string) => {
    const expected = Buffer.from(sign(payload));
    const given = Buffer.from(mac);
    return expected.length === given.length && timingSafeEqual(expected, given);
  };
  if (a === "nl") {
    if (!check(`nl.${b}`)) return null;
    const email = Buffer.from(b, "base64url").toString("utf8");
    return /^[^\s@]+@[^\s@]+$/.test(email) ? { profileId: null, email, list: "newsletter" } : null;
  }
  const [profileId, list] = [a, b];
  if (list !== "projects" && list !== "reminders") return null;
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return null;
  if (!check(`${profileId}.${list}`)) return null;
  return { profileId, email: null, list };
}
