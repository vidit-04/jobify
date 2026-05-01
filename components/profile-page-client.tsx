"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { ProfileSetup } from "@/components/profile-setup";

type Profile = {
  roles: string[];
  experienceYears: number;
  skills: string[];
} | null;

export function ProfilePageClient({ initialProfile }: { initialProfile: Profile }) {
  return (
    <main className="min-h-screen p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>
          <p className="text-sm text-slate-600">Update roles, YOE, and skills anytime.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            href="/dashboard"
          >
            Back to dashboard
          </Link>
          <button
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            Sign out
          </button>
        </div>
      </header>

      <ProfileSetup
        initialProfile={initialProfile}
        onSaved={() => window.location.reload()}
      />
    </main>
  );
}

