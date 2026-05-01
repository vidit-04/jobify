import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";
import { ProfilePageClient } from "@/components/profile-page-client";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const profile = await prisma.userProfile.findUnique({
    where: { userId: session.user.id },
    select: { roles: true, experienceYears: true, skills: true },
  });

  return (
    <ProfilePageClient
      initialProfile={
        profile
          ? {
              roles: profile.roles,
              experienceYears: profile.experienceYears ?? 0,
              skills: profile.skills ?? [],
            }
          : null
      }
    />
  );
}

