import "server-only";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { accountEmails } from "@/lib/donor-emails";
import { unsubscribeToken } from "@/lib/email-links";
import { site } from "@/content/site";
import type { ProjectRow } from "@/lib/campaigns";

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

  let sent = 0;
  async function worker() {
    for (let r = queue.shift(); r; r = queue.shift()) {
      // Claim first (primary key makes this race-safe), then send.
      const { error: claim } = await db.from("project_notifications").insert({ project_id: project.id, profile_id: r.id });
      if (claim) continue; // someone else sent it already
      const ok = await sendEmail(
        accountEmails.newProject({
          to: r.email as string,
          name: r.full_name as string | null,
          title: project.title,
          summary: project.summary,
          when: project.when_label,
          projectUrl: `${baseUrl}/campaigns/${project.slug}`,
          giveUrl: `${baseUrl}/donate?for=${encodeURIComponent(project.slug)}#give`,
          unsubscribe: `${baseUrl}/unsubscribe?t=${encodeURIComponent(unsubscribeToken(r.id as string, "projects"))}`,
          key: `${project.id}-${r.id}`,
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
