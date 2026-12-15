import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseUrl, supabaseAnonKey } from "@/lib/supabase/env";

/**
 * Keeps the donor's Supabase session fresh (rotates the auth cookie) and
 * bounces signed-out visitors away from /account and /admin.
 * Runs only on those paths, so public pages stay fully static.
 */
export async function proxy(request: NextRequest) {
  const url = supabaseUrl;
  const key = supabaseAnonKey;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // getUser() validates the token with Supabase (unlike getSession()).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLogin = request.nextUrl.pathname === "/login";
  if (isLogin) {
    // Already signed in → straight to the account.
    if (!user) return response;
    const account = request.nextUrl.clone();
    account.pathname = "/account";
    account.search = "";
    return NextResponse.redirect(account);
  }

  if (!user) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    const redirect = NextResponse.redirect(login);
    // Carry over any cookie changes (e.g. a cleared, expired session).
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/account/:path*", "/admin/:path*", "/login"],
};
