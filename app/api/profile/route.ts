import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

const upsertSchema = z.object({
  roles: z.array(z.string().min(1)).min(1),
  experienceYears: z.coerce.number().int().min(0).max(60),
  skills: z.array(z.string().min(1)).default([]),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const profile = await prisma.userProfile.findUnique({
    where: { userId: session.user.id },
    select: { roles: true, experienceYears: true, skills: true },
  });

  return Response.json({ profile });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = upsertSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });

  const saved = await prisma.userProfile.upsert({
    where: { userId: session.user.id },
    update: {
      roles: parsed.data.roles,
      experienceYears: parsed.data.experienceYears,
      skills: parsed.data.skills,
    },
    create: {
      userId: session.user.id,
      roles: parsed.data.roles,
      experienceYears: parsed.data.experienceYears,
      skills: parsed.data.skills,
      experience: [],
      projects: [],
      constraints: [],
    },
    select: { roles: true, experienceYears: true, skills: true },
  });

  return Response.json({ ok: true, profile: saved });
}

