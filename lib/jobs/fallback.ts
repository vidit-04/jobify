import type { NormalizedJob } from "./types";

export function getFallbackJobs(): NormalizedJob[] {
  return [
    {
      title: "Software Engineer Intern",
      company: "Demo Company",
      location: "Remote",
      salaryMin: 500000,
      salaryMax: 800000,
      applyUrl: "https://example.com/apply",
      description: "Looking for a software engineer skilled in React, Node.js, MongoDB",
      source: "fallback",
      sourceJobId: "fallback-se-intern",
    },
    {
      title: "Backend Developer",
      company: "Fallback Labs",
      location: "Bengaluru",
      salaryMin: 900000,
      salaryMax: 1500000,
      applyUrl: "https://example.com/backend-apply",
      description: "Build REST APIs with Node.js, Prisma, MongoDB, and distributed systems basics.",
      source: "fallback",
      sourceJobId: "fallback-backend-dev",
    },
    {
      title: "Frontend Developer",
      company: "Fallback Labs",
      location: "Remote",
      salaryMin: 850000,
      salaryMax: 1400000,
      applyUrl: "https://example.com/frontend-apply",
      description: "Build accessible React and TypeScript user interfaces with Tailwind.",
      source: "fallback",
      sourceJobId: "fallback-frontend-dev",
    },
  ];
}

