import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateText } from "@/lib/ai/client";
import { resumePrompt } from "@/lib/ai/prompts";
import { prisma } from "@/lib/db/prisma";
import { createLogger, finishAutomationRun, requestId, startAutomationRun } from "@/lib/logger";
import { aiInputSchema } from "@/lib/utils/validation";
import { formatUserProfileForAI } from "@/lib/profile/format";

export async function POST(request: Request) {
  const rid = requestId();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = aiInputSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const runId = await startAutomationRun({
    jobId: parsed.data.jobId,
    status: "running",
    initialLog: { level: "info", msg: "AI Resume Generation Started", data: { jobId: parsed.data.jobId } },
  });
  const log = createLogger({
    requestId: rid,
    route: "/api/ai/resume",
    userId: session.user.id,
    jobId: parsed.data.jobId,
    automationRunId: runId,
  });

  try {
    await log.info("Request start");
    await log.debug("Request input", { jobId: parsed.data.jobId });

    const job = await prisma.job.findUnique({
      where: { id: parsed.data.jobId },
      select: { id: true, title: true, company: true, description: true },
    });
    if (!job) {
      await log.error("Job not found", { jobId: parsed.data.jobId });
      await finishAutomationRun({ automationRunId: runId, status: "failed" });
      return Response.json({ error: "Job not found", automationRunId: runId }, { status: 404 });
    }
    await log.debug("Job fetched", { title: job.title, company: job.company });

    const profile = await prisma.userProfile.findUnique({
      where: { userId: session.user.id },
    });
    await log.debug(
      "User profile fetched",
      profile ? { roles: profile.roles, experienceYears: profile.experienceYears, skillsCount: profile.skills?.length ?? 0 } : null,
    );

    await log.info("Calling AI model...");
    const generated = await generateText(
      resumePrompt(job.description ?? `${job.title} at ${job.company}`, formatUserProfileForAI(profile)),
    );
    await log.info("AI model responded", { chars: generated.length });

    await log.info("Saving resume to DB");
    const created = await prisma.resumeVersion.create({
      data: {
        userId: session.user.id,
        jobId: job.id,
        content: generated,
      },
      select: { id: true },
    });
    await log.info("Resume saved", { resumeId: created.id });

    await log.info("Response", { ok: true });
    await finishAutomationRun({ automationRunId: runId, status: "completed" });
    return Response.json({ content: generated, automationRunId: runId });
  } catch (e) {
    await log.error("Unhandled error", e);
    await finishAutomationRun({ automationRunId: runId, status: "failed" });
    return Response.json({ error: "AI resume generation failed", automationRunId: runId }, { status: 500 });
  }
}
