import type { NormalizedJob } from "../types";

/**
 * Placeholder adapter.
 * Greenhouse is often company-specific and requires a board token or board URL.
 * We'll keep the adapter shape consistent so it can be wired later without touching ingestion.
 */
export async function fetchJobsFromGreenhouse(): Promise<NormalizedJob[]> {
  return [];
}

