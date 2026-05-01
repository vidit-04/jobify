import axios from "axios";
import type { NormalizedJob } from "../types";

type JSearchRawJob = {
  job_id?: string;
  job_title?: string;
  employer_name?: string;
  job_location?: string;
  job_min_salary?: number | string | null;
  job_max_salary?: number | string | null;
  job_apply_link?: string;
  job_google_link?: string;
  job_description?: string;
};

function parseSalary(input?: number | string | null): number | undefined {
  if (input === null || input === undefined) return undefined;
  const n = Number(input);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined;
}

function normalize(job: JSearchRawJob): NormalizedJob | null {
  return {
    title: job?.job_title ?? "Untitled role",
    company: job?.employer_name ?? "Unknown",
    location: job?.job_location,
    salaryMin: parseSalary(job?.job_min_salary),
    salaryMax: parseSalary(job?.job_max_salary),
    applyUrl: job?.job_apply_link || job?.job_google_link || undefined,
    source: "jsearch",
    sourceJobId: job?.job_id || undefined,
    description: job?.job_description,
  };
}

export async function fetchJobsFromJSearch(query: string, location?: string): Promise<NormalizedJob[]> {
  const rapidApiKey = process.env.RAPIDAPI_KEY;
  const rapidApiHost = process.env.RAPIDAPI_HOST || "jsearch.p.rapidapi.com";
  if (!rapidApiKey) return [];

  const response = await axios.get(`https://${rapidApiHost}/search`, {
    params: {
      query: location ? `${query} in ${location}` : query,
      page: "1",
      num_pages: "1",
    },
    headers: {
      "x-rapidapi-host": rapidApiHost,
      "x-rapidapi-key": rapidApiKey,
    },
    timeout: 12000,
  });

  const results = Array.isArray(response.data?.data) ? response.data.data : [];
  return results.map(normalize).filter(Boolean) as NormalizedJob[];
}

