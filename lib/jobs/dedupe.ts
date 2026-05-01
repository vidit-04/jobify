import type { NormalizedJob } from "./types";

function normalizeKeyPart(input?: string): string {
  return (input ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]+/gu, "");
}

export function jobDedupeKey(job: Pick<NormalizedJob, "title" | "company" | "location">): string {
  return [normalizeKeyPart(job.title), normalizeKeyPart(job.company), normalizeKeyPart(job.location)]
    .filter(Boolean)
    .join("|");
}

export function dedupeJobsByKey(jobs: NormalizedJob[]): NormalizedJob[] {
  const seen = new Set<string>();
  const out: NormalizedJob[] = [];

  for (const job of jobs) {
    const key = jobDedupeKey(job);
    if (!key) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(job);
  }

  return out;
}

