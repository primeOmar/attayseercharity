"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { assertStaff } from "@/lib/admin/session";
import { audit } from "@/lib/admin/audit";
import { createSupabaseAdmin } from "@/lib/supabase/admin";
import { CAMPAIGN_STATUSES, PROJECTS_TAG, type CampaignStatus, type ProjectRow } from "@/lib/campaigns";
import { CAMPAIGN_FIELDS } from "@/lib/content/campaign-fields";
import { SEO_FIELDS } from "@/lib/content/collections";
import { validateDoc, type MediaValue } from "@/lib/content/fields";
import { sanitizeRichText } from "@/lib/content/sanitize";
import { announceProject } from "@/lib/announce";
import { slugify } from "@/lib/utils";
import { siteUrl } from "@/lib/site-url";
import { sendEmail } from "@/lib/email";
import { renderEmail } from "@/lib/donor-emails";
import { unsubscribeToken } from "@/lib/email-links";

export interface CampaignResult {
  ok: boolean;
  message: string;
  errors?: Record<string, string>;
  id?: string;
}

export async function saveCampaign(id: string | null, json: string): Promise<CampaignResult> {
  let staff;
  try {
    staff = await assertStaff("campaigns.manage");
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Not allowed." };
  }
  let input: Record<string, unknown>;
  try {
    input = JSON.parse(json);
  } catch {
    return { ok: false, message: "Malformed form data." };
  }

  const errors: Record<string, string> = {};
  const title = String(input.title ?? "").trim();
  if (title.length < 3 || title.length > 120) errors.title = "3–120 characters.";
  const slug = slugify(String(input.slug ?? "") || title).slice(0, 60);
  if (!slug) errors.slug = "Use letters, numbers and dashes.";
  const status = (CAMPAIGN_STATUSES as readonly string[]).includes(String(input.status)) ? (input.status as CampaignStatus) : "draft";
  const v = validateDoc(CAMPAIGN_FIELDS, input.data);
  Object.assign(errors, v.errors);
  const summary = String(v.value.summary ?? "");
  if (summary.length < 10) errors.summary = "At least 10 characters.";
  const seo = validateDoc(SEO_FIELDS, input.seo, "seo.");
  Object.assign(errors, seo.errors);
  if (v.value.start_date && v.value.end_date && String(v.value.end_date) < String(v.value.start_date)) errors.end_date = "Ends before it starts.";
  // Drafts can be incomplete, except for what the table itself requires.
  const live = status !== "draft" && status !== "archived";
  const hard = ["title", "slug", "summary"];
  const blocking = live ? errors : Object.fromEntries(Object.entries(errors).filter(([k]) => hard.includes(k)));
  if (Object.keys(blocking).length) return { ok: false, message: "Please fix the highlighted fields.", errors };

  const db = createSupabaseAdmin();
  const { data: clash } = await db.from("projects").select("id").eq("slug", slug).neq("id", id ?? "00000000-0000-0000-0000-000000000000").maybeSingle();
  if (clash) return { ok: false, message: "Another campaign uses that web address.", errors: { slug: "Already in use." } };
  const before = id ? ((await db.from("projects").select("*").eq("id", id).maybeSingle()).data as ProjectRow | null) : null;
  if (id && !before) return { ok: false, message: "This campaign no longer exists." };

  const image = v.value.image as MediaValue | null;
  const now = new Date().toISOString();
  const row = {
    slug,
    title,
    summary,
    body: v.value.body ? sanitizeRichText(String(v.value.body)) : null,
    cause_slug: String(v.value.cause_slug || "general"),
    image_key: before?.image_key ?? "ctaChildren",
    image_url: image?.src ?? null,
    gallery: v.value.gallery ?? [],
    category: v.value.category || null,
    beneficiary: v.value.beneficiary || null,
    goal: v.value.goal ?? null,
    raised: v.value.raised ?? null,
    currency: v.value.currency === "USD" ? "USD" : "KES",
    start_date: v.value.start_date ?? null,
    end_date: v.value.end_date ?? null,
    when_label: v.value.when_label || null,
    cta_label: v.value.cta_label || null,
    featured: input.featured === true,
    status,
    seo: seo.value,
    published_at: live ? (before?.published_at ?? now) : (before?.published_at ?? null),
    updated_at: now,
  };

  let savedId = id;
  if (id) {
    const { error } = await db.from("projects").update(row).eq("id", id);
    if (error) return { ok: false, message: error.message };
  } else {
    const { data, error } = await db.from("projects").insert({ ...row, created_by: staff.id }).select("id").single();
    if (error) return { ok: false, message: error.message };
    savedId = data.id as string;
  }
  updateTag(PROJECTS_TAG);

  const changes: string[] = [];
  if (before && before.status !== status) changes.push(`status ${before.status} → ${status}`);
  if (before && Number(before.goal ?? 0) !== Number(row.goal ?? 0)) changes.push(`target ${before.goal ?? "none"} → ${row.goal ?? "none"}`);
  if (before && Number(before.raised ?? 0) !== Number(row.raised ?? 0)) changes.push(`offline gifts ${before.raised ?? 0} → ${row.raised ?? 0}`);
  await audit(staff, {
    action: id ? "campaign.update" : "campaign.create",
    entity: "projects",
    entityId: savedId,
    summary: `${id ? "Updated" : "Created"} campaign “${title}”${changes.length ? ` (${changes.join("; ")})` : ""}`,
    before: before ? { status: before.status, goal: before.goal, raised: before.raised } : null,
    after: { status, goal: row.goal, raised: row.raised },
  });
  return { ok: true, message: live ? "Saved. The website is updated." : "Saved.", id: savedId ?? undefined, errors };
}

const back = (id: string, msg: string, kind: "ok" | "error" = "ok") => redirect(`/admin/campaigns/edit?id=${id}&${kind}=${encodeURIComponent(msg)}`);

export async function setCampaignStatus(form: FormData) {
  const staff = await assertStaff("campaigns.manage");
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "") as CampaignStatus;
  if (!CAMPAIGN_STATUSES.includes(status)) back(id, "Invalid status.", "error");
  const db = createSupabaseAdmin();
  const { data: before } = await db.from("projects").select("title, status, published_at").eq("id", id).maybeSingle();
  if (!before) redirect("/admin/campaigns?error=Not+found");
  const live = !["draft", "archived"].includes(status);
  const { error } = await db
    .from("projects")
    .update({ status, published_at: live ? (before.published_at ?? new Date().toISOString()) : before.published_at, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) back(id, error.message, "error");
  updateTag(PROJECTS_TAG);
  await audit(staff, { action: "campaign.status", entity: "projects", entityId: id, summary: `“${before.title}”: ${before.status} → ${status}` });
  const to = String(form.get("return") ?? "");
  if (to === "list") redirect(`/admin/campaigns?ok=${encodeURIComponent(`“${before.title}” is now ${status}.`)}`);
  back(id, `Status changed to ${status}.`);
}

export async function deleteCampaign(form: FormData) {
  const staff = await assertStaff("campaigns.manage");
  const id = String(form.get("id") ?? "");
  const db = createSupabaseAdmin();
  const { data: p } = await db.from("projects").select("*").eq("id", id).maybeSingle();
  if (!p) redirect("/admin/campaigns");
  const { count } = await db.from("donations").select("id", { count: "exact", head: true }).eq("campaign", p.slug);
  if (count) back(id, `This campaign has ${count} donation record(s). Archive it instead so financial history stays intact.`, "error");
  const { error } = await db.from("projects").delete().eq("id", id);
  if (error) back(id, error.message, "error");
  updateTag(PROJECTS_TAG);
  await audit(staff, { action: "campaign.delete", entity: "projects", entityId: id, summary: `Deleted campaign “${p.title}”`, before: p });
  redirect(`/admin/campaigns?ok=${encodeURIComponent(`Deleted “${p.title}”.`)}`);
}

/** Email the campaign to every donor who opted in to project news (once). */
export async function announceCampaign(form: FormData) {
  const staff = await assertStaff("comms.send").catch(() => assertStaff("campaigns.manage"));
  const id = String(form.get("id") ?? "");
  const db = createSupabaseAdmin();
  const { data: p } = await db.from("projects").select("*").eq("id", id).maybeSingle();
  if (!p) redirect("/admin/campaigns");
  if (!["active", "upcoming"].includes(p.status as string)) back(id, "Only upcoming or active campaigns can be announced.", "error");
  const base = await siteUrl();
  after(async () => {
    try {
      const r = await announceProject(p as ProjectRow, base);
      await audit(staff, { action: "campaign.announce", entity: "projects", entityId: id, summary: `Announced “${p.title}”: ${r.sent} of ${r.recipients} opted-in donors emailed` });
    } catch (e) {
      console.error("[announce]", e);
    }
  });
  back(id, "Announcement is being sent to donors who opted in to project news.");
}

/** Post a progress update; optionally email it to this campaign's opted-in donors. */
export async function postCampaignUpdate(form: FormData) {
  const staff = await assertStaff("campaigns.manage");
  const id = String(form.get("id") ?? "");
  const title = String(form.get("title") ?? "").trim().slice(0, 160);
  const body = String(form.get("body") ?? "").trim().slice(0, 8000);
  if (title.length < 3 || !body) back(id, "Add a title (3+ characters) and the update text.", "error");
  const db = createSupabaseAdmin();
  const { data: p } = await db.from("projects").select("slug, title").eq("id", id).maybeSingle();
  if (!p) redirect("/admin/campaigns");
  const { data: upd, error } = await db.from("campaign_updates").insert({ project_id: id, title, body, created_by: staff.id }).select("id").single();
  if (error) back(id, error.message, "error");
  updateTag(PROJECTS_TAG);

  let note = "Update posted on the campaign page.";
  if (form.get("notify") === "on") {
    const base = await siteUrl();
    // Donors of this campaign who have an account and opted in to project news.
    const { data: gifts } = await db.from("donations").select("email").eq("campaign", p.slug).in("status", ["successful", "refunded"]).limit(20000);
    const emails = [...new Set((gifts ?? []).map((g) => (g.email as string).toLowerCase()))];
    const { data: people } = emails.length
      ? await db.from("profiles").select("id, email, full_name").in("email", emails).eq("notify_projects", true)
      : { data: [] as { id: string; email: string; full_name: string | null }[] };
    const list = people ?? [];
    note = `Update posted; emailing ${list.length} opted-in donor(s) of this campaign.`;
    after(async () => {
      let sent = 0;
      for (const r of list) {
        const unsubscribe = `${base}/unsubscribe?t=${encodeURIComponent(unsubscribeToken(r.id as string, "projects"))}`;
        const mail = renderEmail(
          r.email as string,
          `Update: ${p.title}`,
          {
            heading: title,
            preheader: title,
            paragraphs: [r.full_name ? `Dear ${String(r.full_name).split(" ")[0]},` : "Dear friend,", ...body.split(/\n{2,}/)],
            cta: { label: "See the campaign", href: `${base}/campaigns/${p.slug}` },
            footnote: `You’re receiving this because you gave to ${p.title} and asked for project news.`,
            unsubscribe,
          },
          `campaign-update-${upd!.id}-${r.id}`,
        );
        const ok = await sendEmail({ ...mail, log: { category: "marketing", template: "campaign_update", sentBy: staff.id } });
        if (ok) sent++;
      }
      await audit(staff, { action: "campaign.update_email", entity: "campaign_updates", entityId: upd!.id as string, summary: `Emailed update “${title}” to ${sent} of ${list.length} donors` });
    });
  }
  await audit(staff, { action: "campaign.post_update", entity: "campaign_updates", entityId: upd!.id as string, summary: `Posted update “${title}” on ${p.title}` });
  back(id, note);
}

export async function deleteCampaignUpdate(form: FormData) {
  const staff = await assertStaff("campaigns.manage");
  const id = String(form.get("id") ?? "");
  const updateId = String(form.get("update") ?? "");
  const db = createSupabaseAdmin();
  const { data: u } = await db.from("campaign_updates").select("*").eq("id", updateId).maybeSingle();
  await db.from("campaign_updates").delete().eq("id", updateId);
  updateTag(PROJECTS_TAG);
  await audit(staff, { action: "campaign.delete_update", entity: "campaign_updates", entityId: updateId, summary: `Deleted update “${u?.title}”`, before: u });
  back(id, "Update removed.");
}
