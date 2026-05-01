import type { NormalizedJob } from "./types";
import { dedupeJobsByKey } from "./dedupe";
import { fetchJobsFromAdzuna } from "./adapters/adzuna";
import { fetchJobsFromJSearch } from "./adapters/jsearch";
import { fetchJobsFromGreenhouse } from "./adapters/greenhouse";
export { debugAdapters } from "./adapters/debug";

export async function fetchAndNormalizeJobs(input: {
  query: string;
  location?: string;
}): Promise<NormalizedJob[]> {
  const [adzuna, jsearch, greenhouse] = await Promise.allSettled([
    fetchJobsFromAdzuna(input.query, input.location),
    fetchJobsFromJSearch(input.query, input.location),
    fetchJobsFromGreenhouse(input.query, input.location),
  ]);

  const combined: NormalizedJob[] = [
    ...(adzuna.status === "fulfilled" ? adzuna.value : []),
    ...(jsearch.status === "fulfilled" ? jsearch.value : []),
    ...(greenhouse.status === "fulfilled" ? greenhouse.value : []),
  ];

  return dedupeJobsByKey(combined);
}

