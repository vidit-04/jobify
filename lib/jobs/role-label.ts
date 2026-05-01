import { JOB_ROLES } from "./roles";

function normalize(s: string): string {
  return s.toLowerCase();
}

export function inferRoleLabelFromTitle(title: string): string {
  const t = normalize(title);
  for (const role of JOB_ROLES) {
    if (role.keywords.some((k) => t.includes(normalize(k)))) {
      return role.label;
    }
  }
  return "General Software Role";
}

