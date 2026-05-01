import axios from "axios";
import type { NormalizedJob } from "../types";

type AdzunaRawJob = {
  id?: string | number;
  title?: string;
  company?: { display_name?: string };
  location?: { display_name?: string };
  salary_min?: number | string | null;
  salary_max?: number | string | null;
  redirect_url?: string;
  description?: string;
};

function parseSalary(input?: number | string | null): number | undefined {
  if (input === null || input === undefined) return undefined;
  const n = Number(input);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
}

function normalize(job: AdzunaRawJob): NormalizedJob | null {
  return {
    title: job?.title ?? "Untitled role",
    company: job?.company?.display_name ?? "Unknown",
    location: job?.location?.display_name,
    salaryMin: parseSalary(job?.salary_min),
    salaryMax: parseSalary(job?.salary_max),
    applyUrl: job?.redirect_url || undefined,
    source: "adzuna",
    sourceJobId: job?.id !== undefined ? String(job.id) : undefined,
    description: job?.description,
  };
}

export async function fetchJobsFromAdzuna(query: string, location?: string): Promise<NormalizedJob[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return [];

  const endpoint = `https://api.adzuna.com/v1/api/jobs/in/search/1`;
  const response = await axios.get(endpoint, {
    params: {
      app_id: appId,
      app_key: appKey,
      what: query,
      where: location,
      results_per_page: 20,
      content_type: "application/json",
    },
    timeout: 12000,
  });

  const results = Array.isArray(response.data?.results) ? response.data.results : [];
  return results.map(normalize).filter(Boolean) as NormalizedJob[];
}

