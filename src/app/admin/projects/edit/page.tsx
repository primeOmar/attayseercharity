import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ExternalLink, Send } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { projectImageKeys, type ProjectRow } from "@/lib/campaigns";
import { formatDay } from "@/lib/donor-data";
import { causes } from "@/content/home";
import { PanelHeading, PanelSkeleton } from "@/app/account/parts";
import { ProjectForm } from "../project-form";
import { publishProject, setProjectStatus } from "../actions";

export const metadata = { title: "Edit project" };

/** /admin/projects/edit?id=… */
export default function EditProjectPage({ searchParams }: PageProps<"/admin/projects/edit">) {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <Edit searchParams={searchParams} />
    </Suspense>
  );
}

async function Edit({ searchParams }: Pick<PageProps<"/admin/projects/edit">, "searchParams">) {
  await requireAdmin();
  const q = await searchParams;
  const id = typeof q.id === "string" ? q.id : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = createSupabaseAdmin();
  const [{ data }, { count: subscribers }] = await Promise.all([
    db.from("projects").select("*").eq("id", id).maybeSingle(),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("notify_projects", true),
  ]);
  const project = data as ProjectRow | null;
  if (!project) notFound();

  const banner =
    q.published === "1"
      ? q.notified === "1"
        ? "Published. Announcement emails are being sent to opted-in donors now."
        : "Published — it’s live on the site."
      : q.saved === "1"
        ? "Saved."
        : null;

  return (
    <>
      <PanelHeading eyebrow="Admin · Projects" title={project.title}>
        {project.status !== "draft" && (
          <Link href={`/campaigns/${project.slug}`} className="inline-flex items-center gap-2 rounded-pill border border-ink-950/20 px-5 py-2.5 text-sm font-medium hover:border-ink-950">
            View live <ExternalLink aria-hidden="true" className="size-4" />
          </Link>
        )}
      </PanelHeading>

      {banner && (
        <p role="status" className="mb-6 flex items-center gap-2 rounded-md bg-wash-green px-4 py-3 text-sm text-green-700">
          <CheckCircle2 aria-hidden="true" className="size-4" /> {banner}
        </p>
      )}
      {q.error === "publish" && <p className="mb-6 rounded-md bg-wash-red px-4 py-3 text-sm text-red-700">Publishing failed. Please try again.</p>}

      <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
        <ProjectForm project={project} causes={causes.map((c) => ({ slug: c.slug, title: c.title }))} imageKeys={projectImageKeys} />

        <aside className="grid content-start gap-6">
          <section className="rounded-lg border border-ink-950/10 bg-white p-6">
            <p className="eyebrow text-ink-500">Status</p>
            <p className="mt-2 font-display text-3xl capitalize">{project.status}</p>
            {project.published_at && <p className="mt-1 text-sm text-ink-500">Published {formatDay(project.published_at)}</p>}
            {project.notified_at && <p className="mt-1 text-sm text-ink-500">Donors notified {formatDay(project.notified_at)}</p>}

            {project.status !== "published" ? (
              <form action={publishProject} className="mt-6 grid gap-4">
                <input type="hidden" name="id" value={project.id} />
                {!project.notified_at && (
                  <label className="flex items-start gap-3 text-sm text-ink-700">
                    <input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-5 shrink-0 accent-green-700" />
                    Email the {subscribers ?? 0} donor{subscribers === 1 ? "" : "s"} who opted in to project alerts
                  </label>
                )}
                <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-pill bg-gold-metal px-6 py-3 text-sm font-medium text-ink-950 hover:brightness-110">
                  <Send aria-hidden="true" className="size-4" /> Publish
                </button>
              </form>
            ) : (
              <div className="mt-6 grid gap-3">
                <form action={setProjectStatus}>
                  <input type="hidden" name="id" value={project.id} />
                  <input type="hidden" name="status" value="closed" />
                  <button type="submit" className="w-full rounded-pill border border-ink-950/20 px-6 py-3 text-sm font-medium hover:border-ink-950">
                    Close (hide from site)
                  </button>
                </form>
                <form action={setProjectStatus}>
                  <input type="hidden" name="id" value={project.id} />
                  <input type="hidden" name="status" value="draft" />
                  <button type="submit" className="w-full rounded-pill px-6 py-3 text-sm font-medium text-ink-500 hover:text-ink-950">
                    Move back to draft
                  </button>
                </form>
              </div>
            )}
            <p className="mt-4 text-xs text-ink-500">Announcements go out once per project, never twice.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
