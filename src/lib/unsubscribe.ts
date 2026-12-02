import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { readUnsubscribeToken, type EmailList } from "@/lib/email-links";

const column: Record<EmailList, "notify_projects" | "notify_reminders"> = {
  projects: "notify_projects",
  reminders: "notify_reminders",
};

export const listLabel: Record<EmailList, string> = {
  projects: "new project alerts",
  reminders: "giving reminders",
};

/** Applies a signed unsubscribe token. Returns the list name, or null if invalid. */
export async function unsubscribeWithToken(token: string): Promise<EmailList | null> {
  const parsed = readUnsubscribeToken(token);
  if (!parsed) return null;
  const { error } = await createSupabaseAdmin()
    .from("profiles")
    .update({ [column[parsed.list]]: false, updated_at: new Date().toISOString() })
    .eq("id", parsed.profileId);
  return error ? null : parsed.list;
}
