import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { computeMatchScore } from "@/lib/jobs/match";
import { inferRoleLabelFromTitle } from "@/lib/jobs/role-label";
import { computeReadyStatus } from "@/lib/jobs/ready-status";
import { getFallbackJobs } from "@/lib/jobs/fallback";
import { jobDedupeKey } from "@/lib/jobs/dedupe";
import { createLogger, requestId } from "@/lib/logger";
import { salaryFilterSchema } from "@/lib/utils/validation";

export async function GET(request: Request) {
  const rid = requestId();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const log = createLogger({
    requestId: rid,
    route: "/api/jobs/list",
    userId: session.user.id,
  });
  await log.info("LIST_START", {}, { step: "request-start", status: "started" });

  const url = new URL(request.url);
  const parsed = salaryFilterSchema.safeParse({
    minSalary: url.searchParams.get("minSalary") ?? undefined,
    maxSalary: url.searchParams.get("maxSalary") ?? undefined,
    role: url.searchParams.get("role") ?? undefined,
    minMatchScore: url.searchParams.get("minMatchScore") ?? undefined,
    maxExperienceYears: url.searchParams.get("maxExperienceYears") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  });

  if (!parsed.success) {
    await log.error("LIST_VALIDATION_FAILED", parsed.error.flatten(), {
      step: "validation",
      status: "failed",
    });
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { minSalary, maxSalary, status, role, minMatchScore, maxExperienceYears } = parsed.data;
  const [initialJobs, profile] = await Promise.all([
    prisma.job.findMany({
      where: {
        AND: [
          minSalary !== undefined ? { salaryMax: { gte: minSalary } } : {},
          maxSalary !== undefined ? { salaryMin: { lte: maxSalary } } : {},
        ],
      },
      orderBy: { createdAt: "desc" },
      include: {
        applications: {
          where: { userId: session.user.id, ...(status ? { status } : {}) },
          take: 1,
        },
        resumeVersions: {
          where: { userId: session.user.id },
          take: 1,
          select: { id: true },
        },
        coverLetters: {
          where: { userId: session.user.id },
          take: 1,
          select: { id: true },
        },
      },
    }),
    prisma.userProfile.findUnique({ where: { userId: session.user.id } }),
  ]);
  let jobs = initialJobs;
  if (jobs.length === 0) {
    const fallbackJobs = getFallbackJobs();
    for (const job of fallbackJobs) {
      const dedupeKey = jobDedupeKey(job);
      if (!dedupeKey) continue;
      await prisma.job.upsert({
        where: { dedupeKey },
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
          description: job.description,
          source: job.source,
          sourceJobId: job.sourceJobId,
          dedupeKey,
        },
      });
    }
    jobs = await prisma.job.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        applications: {
          where: { userId: session.user.id, ...(status ? { status } : {}) },
          take: 1,
        },
        resumeVersions: {
          where: { userId: session.user.id },
          take: 1,
          select: { id: true },
        },
        coverLetters: {
          where: { userId: session.user.id },
          take: 1,
          select: { id: true },
        },
      },
    });
    await log.info("LIST_FALLBACK_INSERTED", { count: jobs.length }, { step: "fallback", status: "success" });
  }

  const mappedJobs = jobs
      .filter((j) => (status ? j.applications.length > 0 : true))
      .map((job) => {
        const matchScore = computeMatchScore(job, profile);
        const readyStatus = computeReadyStatus({
          hasResume: job.resumeVersions.length > 0,
          hasCoverLetter: job.coverLetters.length > 0,
        });
        return {
          ...job,
          applicationStatus: job.applications[0]?.status ?? "saved",
          roleLabel: inferRoleLabelFromTitle(job.title),
          matchScore,
          readyStatus,
          experienceYears: profile?.experienceYears ?? null,
        };
      })
      .filter((j) => (role ? j.roleLabel.toLowerCase().includes(role.toLowerCase()) : true))
      .filter((j) => (typeof minMatchScore === "number" ? (j.matchScore ?? 0) >= minMatchScore : true))
      .filter((j) =>
        typeof maxExperienceYears === "number" && typeof j.experienceYears === "number"
          ? j.experienceYears <= maxExperienceYears
          : true,
      );
  await log.info("LIST_JOBS", { count: mappedJobs.length }, { step: "response", status: "success" });
  return Response.json({
    jobs: mappedJobs || [],
  });
}
