import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { updateStatusSchema } from "@/lib/utils/validation";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateStatusSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { jobId, status, notes } = parsed.data;

  const application = await prisma.application.upsert({
    where: {
      userId_jobId: {
        userId: session.user.id,
        jobId,
      },
    },
    update: {
      status,
      notes,
    },
    create: {
      userId: session.user.id,
      jobId,
      status,
      notes,
    },
  });

  return Response.json({ application });
}
