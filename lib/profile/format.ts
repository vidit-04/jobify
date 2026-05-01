import type { UserProfile } from "@prisma/client";

export function formatUserProfileForAI(profile: UserProfile | null): string {
  if (!profile) return "";
  const lines: string[] = [];

  if (profile.roles?.length) lines.push(`Target roles: ${profile.roles.join(", ")}`);
  if (typeof profile.experienceYears === "number")
    lines.push(`Total experience: ${profile.experienceYears} years`);
  if (profile.skills?.length) lines.push(`Skills: ${profile.skills.join(", ")}`);
  if (profile.experience?.length) lines.push(`Experience highlights:\n- ${profile.experience.join("\n- ")}`);
  if (profile.projects?.length) lines.push(`Projects:\n- ${profile.projects.join("\n- ")}`);
  if (profile.constraints?.length) lines.push(`Constraints:\n- ${profile.constraints.join("\n- ")}`);

  return lines.join("\n\n");
}

