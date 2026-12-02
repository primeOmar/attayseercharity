import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import type { ProjectRow } from "@/lib/campaigns";
import { formatDay } from "@/lib/donor-data";
import { PanelHeading, PanelSkeleton } from "@/app/account/parts";
import { cn } from "@/lib/utils";

export const metadata = { title: "Projects" };

export default function AdminProjectsPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={5} />}>
      <List />
    </Suspense>
  );
}

const statusCls = {
  draft: "bg-ink-950/10 text-ink-700",
  published: "bg-green-700/10 text-green-700",
  closed: "bg-gold-500/15 text-gold-700",
} as const;

async function List() {
  await requireAdmin();
  const db = createSupabaseAdmin();
  const [{ data: projects }, { count: subscribers }] = await Promise.all([
    db.from("projects").select("*").order("created_at", { ascending: false }),
    db.from("profiles").select("id", { count: "exact", head: true }).eq("notify_projects", true),
  ]);
  const rows = (projects as ProjectRow[] | null) ?? [];

  return (
    <>
      <PanelHeading eyebrow="Admin" title="Projects">
        <Link href="/admin/projects/new" className="inline-flex items-center gap-2 rounded-pill bg-ink-950 px-6 py-3 text-sm font-medium text-ivory-50 hover:bg-green-700">
          <Plus aria-hidden="true" className="size-4" /> New project
        </Link>
      </PanelHeading>
      <p className="mb-6 text-ink-700">
        <strong className="font-medium text-ink-950">{subscribers ?? 0}</strong> donor{subscribers === 1 ? " has" : "s have"} opted in to new-project
        emails. The initiatives written into the site’s content also show publicly alongside these.
      </p>
      {rows.length ? (
        <ul className="divide-y divide-ink-950/10 rounded-lg border border-ink-950/10 bg-white">
          {rows.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/projects/edit?id=${p.id}`} className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-ink-950/[0.02]">
                <span className="min-w-0">
                  <span className="block font-medium">{p.title}</span>
                  <span className="text-sm text-ink-500">
                    /campaigns/{p.slug}
                    {p.published_at && ` · published ${formatDay(p.published_at)}`}
                    {p.notified_at && " · donors notified"}
                  </span>
                </span>
                <span className={cn("rounded-pill px-2.5 py-1 text-xs font-medium capitalize", statusCls[p.status])}>{p.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-ink-950/20 p-10 text-center text-ink-700">No projects yet — create the first one.</p>
      )}
    </>
  );
}
