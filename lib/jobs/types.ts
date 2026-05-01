export type JobSource = "adzuna" | "jsearch" | "greenhouse" | "fallback";

export type NormalizedJob = {
  title: string;
  company: string;
  location?: string;
  salaryMin?: number;
  salaryMax?: number;
  applyUrl?: string;
  description?: string;
  source: JobSource;
  sourceJobId?: string;
};

