import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed, non-expiring unsubscribe tokens: `<profileId>.<list>.<hmac>`.
 * Lets a donor opt out from any email without signing in, while nobody can
 * unsubscribe someone else (the HMAC needs our secret).
 */
export type EmailList = "projects" | "reminders";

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

export function readUnsubscribeToken(token: string): { profileId: string; list: EmailList } | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [profileId, list, mac] = parts;
  if (list !== "projects" && list !== "reminders") return null;
  if (!/^[0-9a-f-]{36}$/i.test(profileId)) return null;
  const expected = Buffer.from(sign(`${profileId}.${list}`));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { profileId, list };
}
