import nodemailer from "nodemailer";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { generateText } from "@/lib/ai/client";
import { outreachPrompt } from "@/lib/ai/prompts";
import { prisma } from "@/lib/db/prisma";
import { createLogger, finishAutomationRun, requestId, startAutomationRun } from "@/lib/logger";
import { outreachSchema } from "@/lib/utils/validation";
import { formatUserProfileForAI } from "@/lib/profile/format";

function createTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

export async function POST(request: Request) {
  const rid = requestId();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = outreachSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const runId = await startAutomationRun({
    jobId: parsed.data.jobId,
    status: "running",
    initialLog: { level: "info", msg: "AI Outreach Generation Started", data: { jobId: parsed.data.jobId, type: parsed.data.type } },
  });
  const log = createLogger({
    requestId: rid,
    route: "/api/ai/outreach",
    userId: session.user.id,
    jobId: parsed.data.jobId,
    automationRunId: runId,
  });

  try {
    await log.info("Request start");
    await log.debug("Request input", parsed.data);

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
  const message = await generateText(
    outreachPrompt(
      job.description ?? `${job.title} at ${job.company}`,
      parsed.data.recruiterName,
      job.company,
    ) + (profile ? `\n\nCandidate profile:\n${formatUserProfileForAI(profile)}` : ""),
  );
  await log.info("AI model responded", { chars: message.length });

  await log.info("Saving outreach to DB");
  const created = await prisma.outreachMessage.create({
    data: {
      userId: session.user.id,
      jobId: job.id,
      type: parsed.data.type,
      content: message,
    },
    select: { id: true },
  });
  await log.info("Outreach saved", { outreachId: created.id });

  if (parsed.data.sendEmail && parsed.data.toEmail) {
    const transporter = createTransporter();
    if (!transporter) {
      await log.error("Email transporter missing credentials");
      await finishAutomationRun({ automationRunId: runId, status: "failed" });
      return Response.json(
        { error: "Email credentials are missing. Set EMAIL_USER and EMAIL_PASS.", automationRunId: runId },
        { status: 400 },
      );
    }

    await log.info("Sending email", { to: parsed.data.toEmail });
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: parsed.data.toEmail,
      subject: "Application outreach",
      text: message,
    });
    await log.info("Email sent", { to: parsed.data.toEmail });
  }

  await log.info("Response", { ok: true });
  await finishAutomationRun({ automationRunId: runId, status: "completed" });
  return Response.json({ content: message, outreachMessageId: created.id, automationRunId: runId });
  } catch (e) {
    await log.error("Unhandled error", e);
    await finishAutomationRun({ automationRunId: runId, status: "failed" });
    return Response.json({ error: "AI outreach generation failed", automationRunId: runId }, { status: 500 });
  }
}
