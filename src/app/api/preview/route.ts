import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/admin/session";
import { can } from "@/lib/admin/permissions";

/**
 * Draft preview for staff: /api/preview?enable=1&to=/about shows unpublished
 * drafts across the site (cache bypassed). /api/preview?disable=1 exits.
 * Only staff who can edit content may switch it on.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const to = url.searchParams.get("to") ?? "/";
  // Only site-relative paths, never another origin.
  const target = to.startsWith("/") && !to.startsWith("//") ? to : "/";
  const draft = await draftMode();

  if (url.searchParams.get("disable")) {
    draft.disable();
    redirect(target);
  }

  const staff = await getStaff();
  if (!staff || !can(staff.role, "content.edit")) {
    return new Response("Only signed-in editors can preview drafts.", { status: 403 });
  }
  draft.enable();
  redirect(target);
}
