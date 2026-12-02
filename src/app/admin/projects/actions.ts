"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDonor } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { PROJECTS_TAG, projectImageKeys, type ProjectRow } from "@/lib/campaigns";
import { announceProject } from "@/lib/announce";
import { causes } from "@/content/home";
import { headers } from "next/headers";

export interface ProjectFormState {
  error?: string;
  fieldErrors?: Partial<Record<"title" | "slug" | "summary" | "goal", string>>;
}

async function assertAdmin() {
  const donor = await getDonor();
  if (!donor?.isAdmin) redirect("/account");
  return donor;
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

async function baseUrl() {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host"))?.split(",")[0].trim();
  if (process.env.NEXT_PUBLIC_SITE_URL && process.env.VERCEL_ENV === "production") return process.env.NEXT_PUBLIC_SITE_URL;
  if (!host) return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return `${/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https"}://${host}`;
}

/** Create or update a project (stays draft until published). */
export async function saveProject(_prev: ProjectFormState, form: FormData): Promise<ProjectFormState> {
  const admin = await assertAdmin();
  const str = (k: string) => String(form.get(k) ?? "").trim();
  const id = str("id") || null;
  const title = str("title");
  const slug = slugify(str("slug") || title);
  const summary = str("summary");
  const goalRaw = str("goal").replace(/[,\s]/g, "");
  const goal = goalRaw ? Number(goalRaw) : null;
  const raisedRaw = str("raised").replace(/[,\s]/g, "");
  const raised = raisedRaw ? Number(raisedRaw) : null;

  const fieldErrors: ProjectFormState["fieldErrors"] = {};
  if (title.length < 3 || title.length > 120) fieldErrors.title = "3–120 characters.";
  if (!slug) fieldErrors.slug = "Use letters, numbers and dashes.";
  if (summary.length < 10 || summary.length > 400) fieldErrors.summary = "10–400 characters.";
  if (goal !== null && !(goal > 0)) fieldErrors.goal = "Enter a positive number, or leave empty.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const row = {
    slug,
    title,
    summary,
    body: str("body").slice(0, 8000) || null,
    cause_slug: causes.some((c) => c.slug === str("cause_slug")) ? str("cause_slug") : causes[0].slug,
    image_key: (projectImageKeys as string[]).includes(str("image_key")) ? str("image_key") : "ctaChildren",
    when_label: str("when_label").slice(0, 60) || null,
    goal,
    raised: raised !== null && raised >= 0 ? raised : null,
    currency: str("currency") === "USD" ? "USD" : "KES",
    featured: form.get("featured") === "on",
    updated_at: new Date().toISOString(),
  };

  const db = createSupabaseAdmin();
  const result = id
    ? await db.from("projects").update(row).eq("id", id).select("id, status").single()
    : await db.from("projects").insert({ ...row, created_by: admin.id }).select("id, status").single();
  if (result.error) {
    return result.error.code === "23505" ? { fieldErrors: { slug: "That web address is already used." } } : { error: result.error.message };
  }
  if (result.data.status !== "draft") updateTag(PROJECTS_TAG);
  redirect(`/admin/projects/edit?id=${result.data.id}&saved=1`);
}

/** Publish → visible on the site immediately, then email opted-in donors (once). */
export async function publishProject(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "");
  const notify = form.get("notify") === "on";
  const db = createSupabaseAdmin();
  const { data: project, error } = await db
    .from("projects")
    .update({ status: "published", published_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();
  if (error || !project) redirect(`/admin/projects/edit?id=${id}&error=publish`);

  updateTag(PROJECTS_TAG);

  if (notify && !project.notified_at) {
    const url = await baseUrl();
    // Send after responding, so the admin isn't kept waiting.
    after(async () => {
      try {
        const r = await announceProject(project as ProjectRow, url);
        console.info(`[announce] ${project.slug}: sent ${r.sent}/${r.recipients}`);
      } catch (err) {
        console.error("[announce] failed", err);
      }
    });
  }
  redirect(`/admin/projects/edit?id=${id}&published=1${notify ? "&notified=1" : ""}`);
}

export async function setProjectStatus(form: FormData) {
  await assertAdmin();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!["draft", "closed"].includes(status)) redirect(`/admin/projects/edit?id=${id}`);
  await createSupabaseAdmin().from("projects").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  updateTag(PROJECTS_TAG);
  redirect(`/admin/projects/edit?id=${id}`);
}
