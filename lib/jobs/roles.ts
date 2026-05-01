export const JOB_ROLES = [
  { key: "sde", label: "SDE (Software Development Engineer)", keywords: ["sde", "software development engineer", "software engineer", "software developer"] },
  { key: "swe", label: "SWE (Software Engineer)", keywords: ["swe", "software engineer", "software developer"] },
  { key: "mts", label: "MTS (Member of Technical Staff)", keywords: ["mts", "member of technical staff"] },
  { key: "amts", label: "AMTS (Associate Member of Technical Staff)", keywords: ["amts", "associate member of technical staff"] },
  { key: "frontend", label: "Frontend Engineer", keywords: ["frontend", "front-end", "react", "ui engineer"] },
  { key: "backend", label: "Backend Engineer", keywords: ["backend", "back-end", "api", "server-side"] },
  { key: "fullstack", label: "Full Stack Engineer", keywords: ["full stack", "fullstack"] },
] as const;

export type JobRoleKey = (typeof JOB_ROLES)[number]["key"];

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s\-]/g, " ").replace(/\s+/g, " ").trim();
}

export function titleMatchesAnyRole(title: string, roles: string[]): boolean {
  const t = normalize(title);
  if (!t) return false;

  const roleSet = new Set(roles.map((r) => normalize(r)));

  for (const role of JOB_ROLES) {
    if (!roleSet.has(role.key) && !roleSet.has(normalize(role.label))) continue;
    if (role.keywords.some((kw) => t.includes(normalize(kw)))) return true;
  }

  // If user passed arbitrary role strings, also do direct substring match.
  for (const r of roleSet) {
    if (r && t.includes(r)) return true;
  }

  return false;
}

