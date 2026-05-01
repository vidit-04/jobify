import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getServerSession } from "next-auth";
import { chromium } from "playwright";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { createLogger, finishAutomationRun, requestId, startAutomationRun } from "@/lib/logger";
import { aiInputSchema } from "@/lib/utils/validation";

export async function POST(request: Request) {
  const rid = requestId();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = aiInputSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });

  const runId = await startAutomationRun({
    jobId: parsed.data.jobId,
    status: "running",
    initialLog: { level: "info", msg: "Resume PDF Generation Started", data: parsed.data },
  });
  const log = createLogger({
    requestId: rid,
    route: "/api/resume/pdf",
    userId: session.user.id,
    jobId: parsed.data.jobId,
    automationRunId: runId,
  });

  try {
    const latest = await prisma.resumeVersion.findFirst({
      where: { jobId: parsed.data.jobId, userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, content: true },
    });
    if (!latest) {
      await log.error("No resume version found", null, { step: "fetch-resume", status: "failed" });
      await finishAutomationRun({ automationRunId: runId, status: "failed" });
      return Response.json({ error: "No resume found for this job", automationRunId: runId }, { status: 404 });
    }

    const resumesDir = path.join(process.cwd(), "public", "resumes");
    await mkdir(resumesDir, { recursive: true });
    const filename = `${session.user.id}_${parsed.data.jobId}.pdf`;
    const outputPath = path.join(resumesDir, filename);
    const outputUrl = `/resumes/${filename}`;

    const html = `<!doctype html><html><body style="font-family: Arial, sans-serif; padding: 24px; white-space: pre-wrap;">${latest.content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")}</body></html>`;

    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "domcontentloaded" });
    const pdf = await page.pdf({ format: "A4", printBackground: true, margin: { top: "20px", right: "20px", bottom: "20px", left: "20px" } });
    await browser.close();
    await writeFile(outputPath, pdf);

    await prisma.resumeVersion.update({
      where: { id: latest.id },
      data: { pdfPath: outputUrl },
    });

    await log.info("PDF generated", { pdfUrl: outputUrl }, { step: "generate-pdf", status: "success" });
    await finishAutomationRun({ automationRunId: runId, status: "completed" });
    return Response.json({ pdfUrl: outputUrl, automationRunId: runId });
  } catch (e) {
    await log.error("PDF generation failed", e, { step: "generate-pdf", status: "failed" });
    await finishAutomationRun({ automationRunId: runId, status: "failed" });
    return Response.json({ error: "PDF generation failed", automationRunId: runId }, { status: 500 });
  }
}

