import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "./env";

/**
 * Per-request Supabase client acting as the signed-in donor (their session
 * cookie), so row-level security applies. Use in Server Components, Server
 * Actions and Route Handlers. Reads cookies → must render behind <Suspense>.
 */
export async function createSupabaseServer() {
  const store = await cookies();
  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: cookies are read-only there. The
          // proxy refreshes the session on the next request, so this is safe.
        }
      },
    },
  });
}
