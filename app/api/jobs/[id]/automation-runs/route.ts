import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  if (!id) return Response.json({ error: "Invalid jobId" }, { status: 400 });

  const runs = await prisma.automationRun.findMany({
    where: { jobId: id },
    orderBy: { createdAt: "desc" },
    take: 25,
    select: { id: true, status: true, createdAt: true, logs: true },
  });

  return Response.json({ runs });
}

