import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!id) return Response.json({ error: "Invalid jobId" }, { status: 400 });

  const [job, latestResume, latestCover, outreachEmail, outreachLinkedIn] = await Promise.all([
    prisma.job.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        company: true,
        location: true,
        salaryMin: true,
        salaryMax: true,
        applyUrl: true,
        description: true,
        source: true,
        createdAt: true,
      },
    }),
    prisma.resumeVersion.findFirst({
      where: { jobId: id, userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, content: true, pdfPath: true, createdAt: true },
    }),
    prisma.coverLetter.findFirst({
      where: { jobId: id, userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, content: true, createdAt: true },
    }),
    prisma.outreachMessage.findFirst({
      where: { jobId: id, userId: session.user.id, type: "email" },
      orderBy: { createdAt: "desc" },
      select: { id: true, content: true, createdAt: true },
    }),
    prisma.outreachMessage.findFirst({
      where: { jobId: id, userId: session.user.id, type: "linkedin" },
      orderBy: { createdAt: "desc" },
      select: { id: true, content: true, createdAt: true },
    }),
  ]);

  if (!job) return Response.json({ error: "Job not found" }, { status: 404 });

  const [resumeVersions, coverVersions, outreachVersions] = await Promise.all([
    prisma.resumeVersion.findMany({
      where: { jobId: id, userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, pdfPath: true, content: true },
      take: 25,
    }),
    prisma.coverLetter.findMany({
      where: { jobId: id, userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, content: true },
      take: 25,
    }),
    prisma.outreachMessage.findMany({
      where: { jobId: id, userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true, type: true, content: true },
      take: 25,
    }),
  ]);

  return Response.json({
    job,
    latest: {
      resume: latestResume,
      coverLetter: latestCover,
      outreachEmail,
      outreachLinkedIn,
    },
    versions: {
      resume: resumeVersions,
      coverLetter: coverVersions,
      outreach: outreachVersions,
    },
  });
}

