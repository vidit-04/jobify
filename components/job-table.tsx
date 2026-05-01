"use client";

import { useMemo } from "react";

export type JobTableRow = {
  id: string;
  title: string;
  company: string;
  roleLabel?: string;
  location?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  applyUrl?: string | null;
  matchScore?: number;
  yoe?: number | null;
  readyStatus?: "NOT_READY" | "PARTIAL" | "READY";
};

function salaryLabel(job: JobTableRow): string {
  if (!job.salaryMin && !job.salaryMax) return "Not disclosed";
  if (job.salaryMin && job.salaryMax) return `$${job.salaryMin} - $${job.salaryMax}`;
  return `$${job.salaryMin || job.salaryMax}`;
}

export function JobTable({
  jobs,
  onRowClick,
  onGenerateAll,
  onAssistApply,
}: {
  jobs: JobTableRow[];
  onRowClick: (jobId: string) => void;
  onGenerateAll: (jobId: string) => void;
  onAssistApply: (jobId: string) => void;
}) {
  const rows = useMemo(() => jobs, [jobs]);

  return (
    <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-md">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-100">
          <tr>
            <th className="px-3 py-2">Job Title</th>
            <th className="px-3 py-2">Company</th>
            <th className="px-3 py-2">Role</th>
            <th className="px-3 py-2">Salary</th>
            <th className="px-3 py-2">YOE</th>
            <th className="px-3 py-2">Match %</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((job) => (
            <tr
              key={job.id}
              className="cursor-pointer border-t border-slate-100 align-top hover:bg-slate-50"
              onClick={() => onRowClick(job.id)}
            >
              <td className="px-3 py-2">
                <p className="font-medium text-slate-900">{job.title}</p>
                <p className="text-xs text-slate-500">{job.location || "Location not specified"}</p>
              </td>
              <td className="px-3 py-2">{job.company}</td>
              <td className="px-3 py-2">{job.roleLabel ?? "—"}</td>
              <td className="px-3 py-2">{salaryLabel(job)}</td>
              <td className="px-3 py-2">{typeof job.yoe === "number" ? job.yoe : "—"}</td>
              <td className="px-3 py-2">{typeof job.matchScore === "number" ? `${job.matchScore}%` : "—"}</td>
              <td className="px-3 py-2">{job.readyStatus ?? "NOT_READY"}</td>
              <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50"
                    onClick={() => onGenerateAll(job.id)}
                  >
                    Generate All
                  </button>
                  <button
                    type="button"
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    onClick={() => onAssistApply(job.id)}
                    disabled={!job.applyUrl}
                  >
                    Assist Apply
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td className="px-3 py-6 text-sm text-slate-600" colSpan={8}>
                No jobs found — check logs.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </section>
  );
}

