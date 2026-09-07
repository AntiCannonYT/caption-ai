import type { NextRequest } from "next/server";

/**
 * Route Handlers (unlike Server Actions) get no built-in CSRF protection
 * from Next.js — a POST to /api/generate or /api/captions rides on
 * whatever cookies the browser already has for this origin, so another
 * site's page could trigger one against a signed-in user (spend their
 * trial generations, write junk into their history) just by having their
 * browser send the request.
 *
 * Real browsers always send `Origin` on a cross-site-capable POST. We
 * require it to be present and match this deployment's own host — no
 * Origin, or a mismatched one, is rejected. This also incidentally blocks
 * anonymous scripted abuse of /api/generate in the (misconfigured) case
 * where Supabase env vars are missing in production, since a bare `curl`
 * doesn't send an Origin header either.
 */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === request.nextUrl.host;
  } catch {
    return false;
  }
}
