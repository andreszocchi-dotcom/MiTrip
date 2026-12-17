# Prompt log: database-unavailable (fix)

Agent: Claude Code (Opus 5.5), cloud session. Session date: Dec 17, 2026.

## How this fix came about
> MiTrip wouldn't open last night (Dec 16). Find out why and fix it. Note: the Supabase project "MiTrip test" was auto-paused on Dec 1 for inactivity, so check whether the app depends on it and fail more gracefully when the database is unreachable.

## What the agent found
- **The live app doesn't use "MiTrip test".** Only the two database tests (`data-isolation.test.ts`, `trip-members.test.ts`) and the GitHub check use it, through the `TEST_SUPABASE_*` settings. The live site reads `NEXT_PUBLIC_SUPABASE_*` on Vercel, which point at the live project. So that pause can't stop the live site opening.
- **No code changed before Dec 16.** The last merge and Vercel deploy were Nov 24 (#76), and its checks passed.
- **The app had no plan for an unreachable database.** `src/proxy.ts` asks Supabase "who is logged in?" before every page. Tried locally against a fake Supabase:
  - If Supabase doesn't answer, that question waits forever (there was no time limit), so for a signed-in visitor **no page opens at all**. Logged-out visitors are unaffected, because there's nothing to ask.
  - If Supabase answers with an error (paused, down, refused), the failed check looked like "not logged in", so a signed-in visitor was sent to log in, where logging in said "That email and password don't match".
  - Pages that ignored load errors showed an empty "Plan your first one" page instead of the trips.
- The most likely cause for Dec 16 is that the **live** Supabase project was paused or unreachable that night; this couldn't be confirmed from the session (no access to the Vercel logs or the Supabase dashboard).

## What the agent built
- `src/lib/supabase/unavailable.ts`: a time limit for Supabase requests, and `isSupabaseUnavailable()`, which tells "can't reach Supabase" apart from ordinary answers like "no one is logged in" or "wrong password".
- `src/proxy.ts`: gives up after 5 seconds. When Supabase can't be reached, pages that need it show "Can't reach your trips right now." with Try again (`src/app/unavailable/page.tsx`); the landing, log in, and privacy pages still open; login cookies are left alone, so no one is logged out.
- `src/lib/supabase/server.ts`: 8-second limit per request, no automatic query retries (they would stack up to over half a minute), and `getUser()`, which all 12 signed-in pages now use, so an outage shows the error page instead of a trip to the login screen.
- `src/app/error.tsx`: a friendly "This page didn't load." with Try again for any page that fails, instead of a blank error screen.
- `src/app/trips/page.tsx`: a failed load shows the error page instead of an empty trip list.
- Log in and sign up say "MiTrip can't reach its database right now…" instead of "wrong password".

## Testing
- Typecheck, lint, `npm test` (new tests for the helper, including a server that never answers) and `npm run build` pass.
- Built app run locally against a fake Supabase that (1) never answers, (2) answers like a paused project (HTTP 540), and (3) drops the connection, with a signed-in cookie: `/` and `/login` open; `/trips`, `/trips/5`, `/dashboard` show the "Can't reach your trips" page (after 5 seconds in case 1, at once in 2 and 3); no cookies changed. Phone-sized screenshots: `docs/screenshots/database-unavailable.png`, `docs/screenshots/login-database-unavailable.png`.
