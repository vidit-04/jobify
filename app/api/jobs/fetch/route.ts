import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import type { NormalizedJob } from "@/lib/jobs/types";
import { fetchAndNormalizeJobs, debugAdapters } from "@/lib/jobs/fetch";
import { jobDedupeKey } from "@/lib/jobs/dedupe";
import { getFallbackJobs } from "@/lib/jobs/fallback";
import { createLogger, requestId } from "@/lib/logger";
import { fetchJobsSchema } from "@/lib/utils/validation";

export async function POST(request: Request) {
  const rid = requestId();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const log = createLogger({
    requestId: rid,
    route: "/api/jobs/fetch",
    userId: session.user.id,
  });
  await log.info("FETCH_START", { userId: session.user.id }, { step: "request-start", status: "started" });

  const body = await request.json().catch(() => null);
  const parsed = fetchJobsSchema.safeParse({
    query: body?.query ?? "software engineer",
    location: body?.location ?? "india",
    page: body?.page ?? 1,
  });
  if (!parsed.success) {
    await log.error("VALIDATION_FAILED", parsed.error.flatten(), { step: "validation", status: "failed" });
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const location = parsed.data.location ?? "india";
  const queries = ["software engineer", "backend developer", "frontend developer"];
  if (!queries.includes(parsed.data.query.toLowerCase())) {
    queries.unshift(parsed.data.query);
  }
  await log.info("ADAPTERS_CALLED", { queries, location }, { step: "adapter-call", status: "started" });

  const perQuery = await Promise.all(
    queries.map(async (query) => {
      const adapterDebug = await debugAdapters(query, location);
      await log.info("API_RESPONSE", { query, ...adapterDebug }, { step: "adapter-response", status: "success" });
      const normalized = await fetchAndNormalizeJobs({ query, location });
      await log.info(
        "NORMALIZED",
        { query, count: normalized.length },
        { step: "normalize", status: "success" },
      );
      return normalized;
    }),
  );

  const combined: NormalizedJob[] = perQuery.flat();
  await log.info("DEDUPED", { count: combined.length }, { step: "dedupe", status: "success" });

  // TEMPORARY: Role filtering bypassed to prevent filtering everything out during ingestion debugging.
  const filtered = combined;

  const fallbackJobs: NormalizedJob[] = getFallbackJobs();

  const jobsToPersist = filtered.length > 0 ? filtered : fallbackJobs;
  if (filtered.length === 0) {
    await log.info(
      "FALLBACK_INSERT_TRIGGERED",
      { fallbackCount: fallbackJobs.length },
      { step: "fallback", status: "success" },
    );
  }

  let created = 0;
  for (const job of jobsToPersist) {
    try {
      const dedupeKey = jobDedupeKey(job);
      if (!dedupeKey) continue;

      await prisma.job.upsert({
        where: {
          dedupeKey,
        },
        update: {
          title: job.title,
          company: job.company,
          location: job.location,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          applyUrl: job.applyUrl,
          description: job.description,
          source: job.source,
          sourceJobId: job.sourceJobId,
        },
        create: {
          title: job.title,
          company: job.company,
          location: job.location,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
          applyUrl: job.applyUrl,
          source: job.source,
          sourceJobId: job.sourceJobId,
          dedupeKey,
          description: job.description,
        },
      });
      created++;
    } catch (error) {
      await log.error("UPSERT_FAILED", { job, error: String(error) }, { step: "db-upsert", status: "failed" });
      // Ignore malformed provider records and continue.
    }
  }

  const dbJobs = await prisma.job.findMany({ take: 1000 });
  await log.info("DB_WRITES", { count: created }, { step: "db-upsert", status: "success" });
  await log.info("DB_TOTAL_JOBS", { count: dbJobs.length }, { step: "db-verify", status: "success" });
  await log.info(
    "FETCH_COMPLETE",
    { returnedCount: jobsToPersist.length, upserted: created },
    { step: "response", status: "success" },
  );

  return Response.json({
    ok: true,
    fetched: jobsToPersist.length,
    upserted: created,
    usedFallback: filtered.length === 0,
    dbTotalJobs: dbJobs.length,
  });
}
