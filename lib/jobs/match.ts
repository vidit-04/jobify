import type { Job, UserProfile } from "@prisma/client";
import { titleMatchesAnyRole } from "./roles";

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);
}

export function computeMatchScore(job: Pick<Job, "title" | "description">, profile: UserProfile | null): number {
  if (!profile) return 0;

  let score = 0;

  // Role match: 0 or 35
  if (profile.roles?.length && titleMatchesAnyRole(job.title, profile.roles)) score += 35;

  // Keyword match: up to 45 (skills tokens found in job description)
  const jd = (job.description ?? "").toLowerCase();
  const skillTokens = new Set([...(profile.skills ?? []), ...(profile.roles ?? [])].flatMap(tokenize));
  let hits = 0;
  for (const tok of skillTokens) {
    if (jd.includes(tok)) hits++;
  }
  if (skillTokens.size > 0) {
    const ratio = Math.min(1, hits / Math.max(8, skillTokens.size));
    score += Math.round(ratio * 45);
  }

  // Experience match: +20 if we don't have requirement; otherwise conservative 10 baseline
  if (typeof profile.experienceYears === "number") score += 20;
  else score += 10;

  return Math.max(0, Math.min(100, score));
}

