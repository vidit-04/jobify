import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { DashboardClient } from "@/components/dashboard-client";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login");
  }

  const [totalJobs, ready, applied, interviews, jobs, profile] = await Promise.all([
    prisma.job.count(),
    prisma.application.count({ where: { userId: session.user.id, status: "ready" } }),
    prisma.application.count({ where: { userId: session.user.id, status: "applied" } }),
    prisma.application.count({ where: { userId: session.user.id, status: "interview" } }),
    prisma.job.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        applications: {
          where: { userId: session.user.id },
          take: 1,
        },
      },
    }),
    prisma.userProfile.findUnique({
      where: { userId: session.user.id },
      select: { roles: true, experienceYears: true, skills: true },
    }),
  ]);

  return (
    <DashboardClient
      userEmail={session.user.email ?? ""}
      initialStats={{ totalJobs, ready, applied, interviews }}
      initialProfile={profile}
      initialJobs={jobs.map((job) => ({
        id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        applyUrl: job.applyUrl,
        description: job.description,
        applicationStatus: job.applications[0]?.status ?? "saved",
      }))}
    />
  );
}
