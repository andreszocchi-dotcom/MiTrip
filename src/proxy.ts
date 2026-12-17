import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { fetchWithTimeout, isSupabaseUnavailable } from "@/lib/supabase/unavailable";

// Pages that need a logged-in user.
const PROTECTED_PATHS = ["/trips", "/starred", "/search", "/dashboard", "/join"];
// Pages a logged-in user has no reason to see.
const LOGGED_OUT_ONLY_PATHS = ["/", "/login", "/signup"];

// Runs before every page request: refreshes the Supabase login session and
// sends visitors to the right place depending on whether they're logged in.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      // A shorter limit than pages: this runs before every page, and a
      // database that never answers used to stop the whole site opening.
      global: { fetch: fetchWithTimeout(5000) },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  // Supabase is paused or down, so we can't tell who this is. Don't treat a
  // signed-in visitor as logged out (and leave their login cookies alone):
  // show "can't reach your trips" in place of pages that need the database.
  // Public pages (landing, log in, privacy) still open.
  if (isSupabaseUnavailable(error)) {
    console.error("Supabase unreachable in proxy:", error?.message);
    if (PROTECTED_PATHS.some((p) => path.startsWith(p))) {
      return NextResponse.rewrite(new URL("/unavailable", request.url));
    }
    return response;
  }

  if (!user && PROTECTED_PATHS.some((p) => path.startsWith(p))) {
    // Come back to this page after logging in (e.g. an invite link).
    const next = path + request.nextUrl.search;
    return redirectKeepingCookies(request, response, `/login?next=${encodeURIComponent(next)}`);
  }
  if (user && LOGGED_OUT_ONLY_PATHS.includes(path)) {
    return redirectKeepingCookies(request, response, "/trips");
  }
  return response;
}

function redirectKeepingCookies(
  request: NextRequest,
  response: NextResponse,
  path: string,
) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
