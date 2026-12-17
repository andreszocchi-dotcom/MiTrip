import type { Metadata } from "next";
import { DatabaseUnavailable } from "@/components/database-unavailable";

export const metadata: Metadata = { title: "Can't reach your trips · MiTrip" };

// src/proxy.ts shows this in place of a signed-in page when Supabase can't
// be reached. The address stays the same, so Try again reloads that page.
export default function UnavailablePage() {
  return <DatabaseUnavailable />;
}
