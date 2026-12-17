"use client";

import { PageHero } from "@/components/page-hero";

// Shown when MiTrip can't reach its database (Supabase paused or down) or a
// page fails to load. Try again reloads, or re-renders when given onRetry.
export function DatabaseUnavailable({
  title = "Can't reach your trips right now.",
  onRetry,
}: {
  title?: string;
  onRetry?: () => void;
}) {
  return (
    <main className="page">
      <PageHero
        title={title}
        subtitle="Your trips are safe. MiTrip's database isn't answering at the moment, so give it a minute and try again."
      >
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => (onRetry ? onRetry() : window.location.reload())}
        >
          Try again
        </button>
      </PageHero>
    </main>
  );
}
