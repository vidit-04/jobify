import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { runAssistApply } from "@/lib/utils/playwright";
import { prisma } from "@/lib/db/prisma";
import { createLogger, finishAutomationRun, requestId, startAutomationRun } from "@/lib/logger";
import { assistApplySchema } from "@/lib/utils/validation";

export async function POST(request: Request) {
  const rid = requestId();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = assistApplySchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const runId = await startAutomationRun({
    jobId: parsed.data.jobId,
    status: "running",
    initialLog: { level: "info", msg: "Assist Apply Started", data: { jobId: parsed.data.jobId } },
  });
  const log = createLogger({
    requestId: rid,
    route: "/api/assist-apply/run",
    userId: session.user.id,
    jobId: parsed.data.jobId,
    automationRunId: runId,
  });

  try {
    await log.info("Request start");
    await log.debug("Request input", parsed.data);

  const job = await prisma.job.findUnique({
    where: { id: parsed.data.jobId },
    select: { applyUrl: true },
  });
  if (!job?.applyUrl) {
    await log.error("Job missing apply URL");
    await finishAutomationRun({ automationRunId: runId, status: "failed" });
    return Response.json({ error: "Job missing apply URL", automationRunId: runId }, { status: 400 });
  }

  await log.info("Launching browser (visible + slow)");
  const result = await runAssistApply({
    applyUrl: job.applyUrl,
    fullName: parsed.data.fullName,
    email: parsed.data.email,
    phone: parsed.data.phone,
  });
  await log.info("Assist apply result", result);
  await finishAutomationRun({ automationRunId: runId, status: result.success ? "completed" : "stopped" });
  return Response.json({ ...result, automationRunId: runId }, { status: result.success ? 200 : 400 });
  } catch (e) {
    await log.error("Unhandled error", e);
    await finishAutomationRun({ automationRunId: runId, status: "failed" });
    return Response.json({ error: "Assist Apply failed", automationRunId: runId }, { status: 500 });
  }
}
