import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseUrl, supabaseAnonKey } from "@/lib/supabase/env";
import { LOCALE_COOKIE, defaultLocale, isLocale, isUnlocalisedPath, splitLocale, type Locale } from "@/i18n/config";

/**
 * 1. Language routing for the public site. English URLs are unprefixed and
 *    rewritten to the internal /en/… tree; Arabic lives under /ar/…. A visitor
 *    with no saved choice whose browser prefers Arabic is sent to /ar once;
 *    after that the language switch's cookie decides.
 * 2. Keeps the donor's Supabase session fresh (rotates the auth cookie) and
 *    bounces signed-out visitors away from /account and /admin. The Supabase
 *    call runs only on those paths, so public pages stay fully static.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isUnlocalisedPath(pathname)) return guard(request, pathname, null);

  const { locale: urlLocale, path } = splitLocale(pathname);
  const prefixed = pathname !== path || /^\/(en|ar)$/.test(pathname);

  // /en/… is only an internal path: send it to the clean English URL.
  // (Generated metadata files such as /en/opengraph-image are served as-is.)
  if (prefixed && urlLocale === "en" && !/\/(opengraph-image|twitter-image|icon|apple-icon)/.test(pathname)) {
    return NextResponse.redirect(new URL(path + search, request.url), 308);
  }

  if (!prefixed) {
    const preferred = preferredLocale(request);
    if (preferred !== defaultLocale) {
      const url = request.nextUrl.clone();
      url.pathname = path === "/" ? `/${preferred}` : `/${preferred}${path}`;
      return NextResponse.redirect(url, 307);
    }
  }

  const locale: Locale = prefixed ? urlLocale : defaultLocale;
  const internal = request.nextUrl.clone();
  internal.pathname = path === "/" ? `/${locale}` : `/${locale}${path}`;
  return guard(request, path, { locale, rewriteTo: internal });
}

/** The visitor's saved choice, else their browser's preference (Arabic or English). */
function preferredLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  const header = request.headers.get("accept-language") ?? "";
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = Number(params.find((p) => p.trim().startsWith("q="))?.split("=")[1] ?? 1);
      return { lang: tag.split("-")[0], q: Number.isFinite(q) ? q : 0 };
    })
    .filter((x) => x.lang === "ar" || x.lang === "en")
    .sort((a, b) => b.q - a.q);
  return ranked[0]?.lang === "ar" ? "ar" : defaultLocale;
}

/**
 * Pass the request on (rewritten to its language tree when `i18n` is given),
 * enforcing sign-in for /account and /admin and skipping /login when signed in.
 * `path` is the language-neutral path.
 */
async function guard(request: NextRequest, path: string, i18n: { locale: Locale; rewriteTo: URL } | null) {
  const next = () => (i18n ? NextResponse.rewrite(i18n.rewriteTo, { request }) : NextResponse.next({ request }));
  const prefix = i18n && i18n.locale !== defaultLocale ? `/${i18n.locale}` : "";

  const isLogin = path === "/login";
  const isPrivate = /^\/(account|admin)(\/|$)/.test(path);
  if (!isLogin && !isPrivate) return next();

  const url = supabaseUrl;
  const key = supabaseAnonKey;
  if (!url || !key) return next();

  let response = next();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = next();
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // getUser() validates the token with Supabase (unlike getSession()).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isLogin) {
    // Already signed in → straight to the account.
    if (!user) return response;
    const account = request.nextUrl.clone();
    account.pathname = `${prefix}/account`;
    account.search = "";
    return NextResponse.redirect(account);
  }

  if (!user) {
    const login = request.nextUrl.clone();
    login.pathname = `${prefix}/login`;
    login.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    const redirect = NextResponse.redirect(login);
    // Carry over any cookie changes (e.g. a cleared, expired session).
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }
  return response;
}

export const config = {
  // Everything except Next internals and files with an extension (images, fonts, robots.txt…).
  matcher: ["/((?!_next/|.*\\.[\\w]+$).*)"],
};
