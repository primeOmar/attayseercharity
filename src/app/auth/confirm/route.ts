import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServer } from "@/lib/supabase/server";
import { localizeHref, splitLocale } from "@/i18n/config";

const TYPES = new Set<EmailOtpType>(["signup", "magiclink", "email", "invite", "recovery", "email_change"]);

/**
 * Target of the link in the sign-in email. Verifies the one-time token, which
 * sets the session cookie, then continues to the requested page.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const tokenHash = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  const rawNext = q.get("next") ?? "/account";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\") ? rawNext : "/account";

  const to = request.nextUrl.clone();
  to.search = "";

  if (tokenHash && type && TYPES.has(type)) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      to.pathname = next;
      return NextResponse.redirect(to);
    }
  }

  to.pathname = localizeHref("/login", splitLocale(next).locale);
  to.searchParams.set("error", "link");
  return NextResponse.redirect(to);
}
