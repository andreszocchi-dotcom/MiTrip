import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { fetchWithTimeout, isSupabaseUnavailable, SupabaseUnavailableError } from "./unavailable";

// A Supabase client for server code (pages, server actions). It reads the
// login session from the browser's cookies. Create a new one per request.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      // Give up on a request that doesn't answer, so a paused or down
      // database shows an error page instead of a page that never opens.
      global: { fetch: fetchWithTimeout() },
      // No automatic retries: with the time limit above, retries would make
      // a visitor wait more than half a minute before seeing that error.
      db: { retry: false },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Pages can't set cookies; src/proxy.ts refreshes the session instead.
          }
        },
      },
    },
  );
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

// The logged-in user, or null if no one is logged in. Throws
// SupabaseUnavailableError when Supabase can't be reached, so pages show
// "can't reach your trips" (src/app/error.tsx) rather than treating a
// signed-in visitor as logged out.
export async function getUser(supabase: ServerClient) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (isSupabaseUnavailable(error)) {
    throw new SupabaseUnavailableError(error);
  }
  return user;
}
