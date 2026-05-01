import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [totalJobs, ready, applied, interviews] = await Promise.all([
    prisma.job.count(),
    prisma.application.count({ where: { userId: session.user.id, status: "ready" } }),
    prisma.application.count({ where: { userId: session.user.id, status: "applied" } }),
    prisma.application.count({ where: { userId: session.user.id, status: "interview" } }),
  ]);

  return Response.json({
    totalJobs,
    ready,
    applied,
    interviews,
  });
}
