import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { projectImageKeys } from "@/lib/campaigns";
import { causes } from "@/content/home";
import { PanelHeading, PanelSkeleton } from "@/app/account/parts";
import { ProjectForm } from "../project-form";

export const metadata = { title: "New project" };

export default function NewProjectPage() {
  return (
    <Suspense fallback={<PanelSkeleton rows={6} />}>
      <NewProject />
    </Suspense>
  );
}

async function NewProject() {
  await requireAdmin();
  return (
    <>
      <PanelHeading eyebrow="Admin · Projects" title="New project" />
      <p className="mb-6 max-w-2xl text-ink-700">Projects start as drafts. Publish when ready — you can choose to email donors who opted in.</p>
      <ProjectForm causes={causes.map((c) => ({ slug: c.slug, title: c.title }))} imageKeys={projectImageKeys} />
    </>
  );
}
