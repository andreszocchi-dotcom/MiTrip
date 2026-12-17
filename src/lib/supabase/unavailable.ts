// What to do when Supabase can't be reached: the project is paused (free
// projects pause after a stretch with no visits), down, or not answering.
//
// Without this, a request to a database that never answers waits forever, so
// a signed-in visitor's page never opened; and a failed login check looked
// exactly like "not logged in", so they were sent to the login page, where
// logging in failed with a wrong-password message.

// How long one server-side request to Supabase may take before we give up.
// Normal requests take well under a second.
export const SUPABASE_TIMEOUT_MS = 8000;

// A fetch for Supabase clients on the server that gives up after `ms`. Any
// signal the caller passes (Supabase's own cancel) still works too.
export function fetchWithTimeout(ms: number = SUPABASE_TIMEOUT_MS): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(ms);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    return fetch(input, { ...init, signal });
  };
}

type MaybeError = { name?: string; status?: number; code?: string; message?: string } | null | undefined;

// True when an error from Supabase means "couldn't reach it", as opposed to
// an ordinary answer like "no one is logged in" or "wrong password".
export function isSupabaseUnavailable(error: MaybeError): boolean {
  if (!error) return false;
  // Supabase Auth: network failure or timeout, or a reply that isn't JSON
  // (like a gateway's "project paused" page).
  if (error.name === "AuthRetryableFetchError" || error.name === "AuthUnknownError") return true;
  // Status 0 means no reply at all; 5xx (including Supabase's 54x codes for
  // paused or unreachable projects) means the service itself is down.
  if (typeof error.status === "number" && (error.status === 0 || error.status >= 500)) return true;
  // Database queries report a failed or timed-out request in the message.
  return /fetch failed|aborted|timeout|timed out|ECONNREFUSED|ENOTFOUND/i.test(error.message ?? "");
}

// Thrown by pages so src/app/error.tsx shows "can't reach your trips" rather
// than an empty page or a trip to the login screen.
export class SupabaseUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("MiTrip can't reach its database right now.", { cause });
    this.name = "SupabaseUnavailableError";
  }
}
