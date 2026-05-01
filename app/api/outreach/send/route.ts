import nodemailer from "nodemailer";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { createLogger, finishAutomationRun, requestId, startAutomationRun } from "@/lib/logger";
import { outreachSendSchema } from "@/lib/utils/validation";

function createTransporter() {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });
}

function isAllowedDomain(email: string): boolean {
  const list = (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (list.length === 0) return true;
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  return list.includes(domain);
}

export async function POST(request: Request) {
  const rid = requestId();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = outreachSendSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });

  const runId = await startAutomationRun({
    jobId: parsed.data.jobId,
    status: "running",
    initialLog: { level: "info", msg: "Outreach Send Started", data: parsed.data },
  });
  const log = createLogger({
    requestId: rid,
    route: "/api/outreach/send",
    userId: session.user.id,
    jobId: parsed.data.jobId,
    automationRunId: runId,
  });

  try {
    if (!isAllowedDomain(parsed.data.recipient)) {
      await log.error("Recipient domain not allowed", { recipient: parsed.data.recipient });
      await finishAutomationRun({ automationRunId: runId, status: "failed" });
      return Response.json({ error: "Recipient domain is not allowlisted", automationRunId: runId }, { status: 400 });
    }

    const transporter = createTransporter();
    if (!transporter) {
      await finishAutomationRun({ automationRunId: runId, status: "failed" });
      return Response.json({ error: "Email credentials missing", automationRunId: runId }, { status: 400 });
    }

    const outreach = await prisma.outreachMessage.findFirst({
      where: { id: parsed.data.outreachMessageId, jobId: parsed.data.jobId, userId: session.user.id },
      select: { id: true, content: true },
    });
    if (!outreach) {
      await finishAutomationRun({ automationRunId: runId, status: "failed" });
      return Response.json({ error: "Outreach message not found", automationRunId: runId }, { status: 404 });
    }

    const existing = await prisma.emailLog.findFirst({
      where: { jobId: parsed.data.jobId, recipient: parsed.data.recipient, status: "sent" },
      select: { id: true },
    });
    if (existing) {
      await finishAutomationRun({ automationRunId: runId, status: "stopped" });
      return Response.json({ error: "Duplicate email prevented", automationRunId: runId }, { status: 409 });
    }

    const limit = Number(process.env.EMAIL_DAILY_LIMIT ?? "20");
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const count = await prisma.emailLog.count({
      where: { status: "sent", sentAt: { gte: dayStart } },
    });
    if (count >= limit) {
      await finishAutomationRun({ automationRunId: runId, status: "stopped" });
      return Response.json({ error: "Daily email limit reached", automationRunId: runId }, { status: 429 });
    }

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: parsed.data.recipient,
      subject: "Quick intro regarding role fit",
      text: outreach.content,
    });

    await prisma.emailLog.create({
      data: {
        jobId: parsed.data.jobId,
        recipient: parsed.data.recipient,
        status: "sent",
        sentAt: new Date(),
      },
    });

    await finishAutomationRun({ automationRunId: runId, status: "completed" });
    return Response.json({ ok: true, automationRunId: runId });
  } catch (e) {
    await log.error("Outreach send failed", e);
    await prisma.emailLog.create({
      data: {
        jobId: parsed.data.jobId,
        recipient: parsed.data.recipient,
        status: "failed",
      },
    });
    await finishAutomationRun({ automationRunId: runId, status: "failed" });
    return Response.json({ error: "Outreach send failed", automationRunId: runId }, { status: 500 });
  }
}

