"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { DatabaseUnavailable } from "@/components/database-unavailable";

// Any page that fails to load (most often because the database can't be
// reached) shows this in place of a blank error screen.
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <DatabaseUnavailable title="This page didn't load." onRetry={retry} />;
}
