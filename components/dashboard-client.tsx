"use client";

import { signOut } from "next-auth/react";
import { useEffect, useMemo, useState } from "react";
import { ProfileSetup } from "@/components/profile-setup";
import Link from "next/link";
import { JobTable, type JobTableRow } from "@/components/job-table";
import { JobDetailModal } from "@/components/job-detail-modal";

type JobRow = {
  id: string;
  title: string;
  company: string;
  location?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  applyUrl?: string | null;
  description?: string | null;
  applicationStatus: "saved" | "ready" | "applied" | "interview" | "rejected";
  matchScore?: number;
  roleLabel?: string;
  readyStatus?: "NOT_READY" | "PARTIAL" | "READY";
  experienceYears?: number | null;
};

type Stats = {
  totalJobs: number;
  ready: number;
  applied: number;
  interviews: number;
};

type Profile = {
  roles: string[];
  experienceYears: number | null;
  skills: string[];
} | null;

export function DashboardClient({
  userEmail,
  initialStats,
  initialProfile,
  initialJobs,
}: {
  userEmail: string;
  initialStats: Stats;
  initialProfile: Profile;
  initialJobs: JobRow[];
}) {
  const [stats, setStats] = useState<Stats>(initialStats);
  const [jobs, setJobs] = useState<JobRow[]>(initialJobs);
  const [profile] = useState<Profile>(initialProfile);
  const [location, setLocation] = useState("India");
  const [minSalary, setMinSalary] = useState("");
  const [maxSalary, setMaxSalary] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [minMatchScore, setMinMatchScore] = useState("");
  const [maxExperienceYears, setMaxExperienceYears] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  useEffect(() => {
    console.log("DASHBOARD_JOBS", jobs);
  }, [jobs]);

  const loadStats = async () => {
    const res = await fetch("/api/dashboard/stats", { cache: "no-store" });
    if (res.ok) setStats(await res.json());
  };

  const loadJobs = async (): Promise<JobRow[]> => {
    if (!profile?.roles?.length) return [];
    const params = new URLSearchParams();
    if (minSalary) params.set("minSalary", minSalary);
    if (maxSalary) params.set("maxSalary", maxSalary);
    if (roleFilter) params.set("role", roleFilter);
    if (minMatchScore) params.set("minMatchScore", minMatchScore);
    if (maxExperienceYears) params.set("maxExperienceYears", maxExperienceYears);

    const res = await fetch(`/api/jobs/list?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json();
    const nextJobs = (data.jobs ?? []) as JobRow[];
    setJobs(nextJobs);
    return nextJobs;
  };

  const generate = async (type: "resume" | "cover-letter", job: JobRow) => {
    if (!profile?.roles?.length) return;
    try {
      const res = await fetch(`/api/ai/${type}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
        }),
      });
      await res.json().catch(() => null);
    } finally {
    }
  };

  const generateOutreach = async (job: JobRow) => {
    if (!profile?.roles?.length) return;
    try {
      const res = await fetch("/api/ai/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
          type: "linkedin",
        }),
      });
      await res.json().catch(() => null);
    } finally {
    }
  };

  const assistApply = async (job: JobRow) => {
    if (!profile?.roles?.length) return;
    if (!job.applyUrl) {
      alert("This job is missing an apply URL. Can't run Assist Apply.");
      return;
    }
    const fullName = window.prompt("Enter full name for assisted apply:");
    if (!fullName) return;

    try {
      const res = await fetch("/api/assist-apply/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
          fullName,
          email: userEmail,
        }),
      });
      const data = await res.json();
      alert(data.message ?? "Assist Apply completed.");
    } finally {
    }
  };

  const generateAll = async (jobId: string) => {
    const job = jobs.find((j) => j.id === jobId);
    if (!job) return;
    await generate("resume", job);
    await generate("cover-letter", job);
    await generateOutreach(job);
    await loadJobs();
  };

  const openDetail = (jobId: string) => {
    setSelectedJobId(jobId);
    setDetailOpen(true);
  };

  const fetchJobs = async () => {
    if (!profile?.roles?.length) return;
    setLoading(true);
    try {
      await fetch("/api/jobs/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: roleFilter || "software engineer", location }),
      });
      await loadStats();
      const nextJobs = await loadJobs();
      const firstJob = nextJobs[0];
      if (firstJob) {
        await generateAll(firstJob.id);
      }
    } finally {
      setLoading(false);
    }
  };

  const statItems = useMemo(
    () => [
      { label: "Total Jobs", value: stats.totalJobs },
      { label: "Ready to Apply", value: stats.ready },
      { label: "Applied", value: stats.applied },
      { label: "Interviews", value: stats.interviews },
    ],
    [stats],
  );

  return (
    <main className="min-h-screen p-6">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Application Dashboard</h1>
          <p className="text-sm text-slate-600">
            User-triggered workflow only. No auto-apply or mass automation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/profile"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            Profile
          </Link>
          <button
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            Sign out
          </button>
        </div>
      </header>

      {!profile?.roles?.length ? (
        <section className="mb-6">
          <ProfileSetup
            initialProfile={
              profile
                ? {
                    roles: profile.roles,
                    experienceYears: profile.experienceYears ?? 0,
                    skills: profile.skills ?? [],
                  }
                : null
            }
            onSaved={() => window.location.reload()}
          />
        </section>
      ) : null}

      <section className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-4">
        {statItems.map((item) => (
          <article key={item.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-md">
            <p className="text-sm text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{item.value}</p>
          </article>
        ))}
      </section>

      <section className="mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-md">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          <input
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            placeholder="Role filter"
          />
          <input
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location"
          />
          <input
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            value={minSalary}
            onChange={(e) => setMinSalary(e.target.value)}
            placeholder="Min salary"
          />
          <input
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            value={maxSalary}
            onChange={(e) => setMaxSalary(e.target.value)}
            placeholder="Max salary"
          />
          <input
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            value={maxExperienceYears}
            onChange={(e) => setMaxExperienceYears(e.target.value)}
            placeholder="Max YOE"
          />
          <input
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            value={minMatchScore}
            onChange={(e) => setMinMatchScore(e.target.value)}
            placeholder="Min match %"
          />
          <div className="flex gap-2">
            <button
              className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-60"
              onClick={fetchJobs}
              disabled={loading || !profile?.roles?.length}
            >
              {loading ? "Fetching..." : "Fetch Jobs"}
            </button>
            <button
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
              onClick={loadJobs}
              disabled={!profile?.roles?.length}
            >
              Filter
            </button>
          </div>
        </div>
      </section>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-md">
        <JobTable
          jobs={
            jobs.map(
              (j): JobTableRow => ({
                id: j.id,
                title: j.title,
                company: j.company,
                location: j.location,
                salaryMin: j.salaryMin,
                salaryMax: j.salaryMax,
                applyUrl: j.applyUrl,
                roleLabel: j.roleLabel,
                matchScore: j.matchScore,
                yoe: j.experienceYears ?? profile?.experienceYears ?? null,
                readyStatus: j.readyStatus,
              }),
            ) ?? []
          }
          onRowClick={openDetail}
          onGenerateAll={generateAll}
          onAssistApply={(id) => {
            const job = jobs.find((j) => j.id === id);
            if (job) void assistApply(job);
          }}
        />
      </section>

      <JobDetailModal
        jobId={selectedJobId}
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setSelectedJobId(null);
          void loadJobs();
        }}
      />
    </main>
  );
}
