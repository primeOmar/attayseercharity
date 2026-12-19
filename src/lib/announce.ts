import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { accountEmails } from "@/lib/donor-emails";
import { unsubscribeToken } from "@/lib/email-links";
import { site } from "@/content/site";
import { getCampaigns, type ProjectRow } from "@/lib/campaigns";
import { donorLocale } from "@/lib/donations";
import { defaultLocale, localizeHref, type Locale } from "@/i18n/config";

const CONCURRENCY = 4;

/**
 * Emails a newly published project to every donor who opted in to project
 * alerts. Idempotent: each (project, donor) pair is logged in
 * project_notifications before sending, so a retry never double-sends.
 */
export async function announceProject(project: ProjectRow, baseUrl = site.url) {
  const db = createSupabaseAdmin();
  const { data: recipients, error } = await db
    .from("profiles")
    .select("id, email, full_name")
    .eq("notify_projects", true);
  if (error) throw new Error(`announce: ${error.message}`);

  const { data: already } = await db.from("project_notifications").select("profile_id").eq("project_id", project.id);
  const done = new Set((already ?? []).map((r) => r.profile_id as string));
  const queue = (recipients ?? []).filter((r) => !done.has(r.id as string));

  // The project's wording per language (Arabic from the editors' translation, else English).
  const wording = new Map<Locale, { title: string; summary: string; when: string | null }>();
  const wordingFor = async (locale: Locale) => {
    if (!wording.has(locale)) {
      const tr = locale === defaultLocale ? undefined : (await getCampaigns(locale)).find((c) => c.slug === project.slug);
      wording.set(locale, { title: tr?.title ?? project.title, summary: tr?.summary ?? project.summary, when: tr?.when ?? project.when_label });
    }
    return wording.get(locale)!;
  };
  const url = (path: string, locale: Locale) => `${baseUrl}${localizeHref(path, locale)}`;

  let sent = 0;
  async function worker() {
    for (let r = queue.shift(); r; r = queue.shift()) {
      // Claim first (primary key makes this race-safe), then send.
      const { error: claim } = await db.from("project_notifications").insert({ project_id: project.id, profile_id: r.id });
      if (claim) continue; // someone else sent it already
      const locale = await donorLocale(r.email as string);
      const w = await wordingFor(locale);
      const ok = await sendEmail(
        accountEmails.newProject({
          to: r.email as string,
          name: r.full_name as string | null,
          title: w.title,
          summary: w.summary,
          when: w.when,
          projectUrl: url(`/campaigns/${project.slug}`, locale),
          giveUrl: url(`/donate?for=${encodeURIComponent(project.slug)}#give`, locale),
          unsubscribe: url(`/unsubscribe?t=${encodeURIComponent(unsubscribeToken(r.id as string, "projects"))}`, locale),
          key: `${project.id}-${r.id}`,
          locale,
        }),
      );
      if (ok) sent++;
      else await db.from("project_notifications").delete().match({ project_id: project.id, profile_id: r.id }); // allow a retry
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  await db.from("projects").update({ notified_at: new Date().toISOString() }).eq("id", project.id);
  return { recipients: (recipients ?? []).length, sent };
}
