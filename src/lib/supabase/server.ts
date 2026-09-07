import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Supabase client for use in Server Components, Route Handlers, and Server
 * Actions. Reads/writes the auth cookies on the current request.
 *
 * Server Components can't set cookies (Next.js throws), so `setAll` is
 * wrapped in a try/catch — the proxy (src/proxy.ts) is what actually keeps
 * the session cookie fresh across requests.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component — ignore, proxy.ts refreshes the session.
          }
        },
      },
    }
  );
}

/** True once NEXT_PUBLIC_SUPABASE_URL / ANON_KEY are set. Lets pages fall
 *  back to sample data during local setup instead of crashing. */
export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
