"use client";

import { useCallback, useEffect, useState } from "react";

type Run = {
  id: string;
  status: string;
  createdAt: string;
  logs: unknown;
};

function formatLog(log: unknown): string {
  const obj = (log && typeof log === "object" ? (log as Record<string, unknown>) : {}) as Record<
    string,
    unknown
  >;
  const ts = typeof obj.ts === "string" ? obj.ts : "";
  const level = typeof obj.level === "string" ? obj.level : "";
  const msg = typeof obj.msg === "string" ? obj.msg : "";
  const data = obj.data ? JSON.stringify(obj.data) : "";
  return `${ts} [${level}] ${msg}${data ? ` ${data}` : ""}`;
}

export function DebugPanel({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  const [runs, setRuns] = useState<Run[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/jobs/${jobId}/automation-runs`, { cache: "no-store" });
      const d = await r.json();
      setRuns(Array.isArray(d?.runs) ? d.runs : []);
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    if (!open) return;
    // Avoid synchronous setState inside effect per eslint rule.
    queueMicrotask(() => {
      void load();
    });
  }, [open, load]);

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white shadow-md">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div>
          <p className="text-sm font-medium text-slate-900">Debug panel</p>
          <p className="text-xs text-slate-500">API/AI/Playwright logs (persisted)</p>
        </div>
        <span className="text-sm text-slate-600">{open ? "Hide logs" : "Show logs"}</span>
      </button>

      {open ? (
        <div className="border-t border-slate-100 p-4">
          {loading ? <p className="text-sm text-slate-600">Loading logs…</p> : null}
          {!loading && runs.length === 0 ? (
            <p className="text-sm text-slate-600">No automation runs yet for this job.</p>
          ) : null}
          <div className="space-y-4">
            {runs.map((run) => {
              const logs = Array.isArray(run.logs) ? (run.logs as unknown[]) : [];
              return (
                <div key={run.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-slate-700">
                      Run {run.id.slice(-6)} • {run.status}
                    </p>
                    <p className="text-xs text-slate-500">{new Date(run.createdAt).toLocaleString()}</p>
                  </div>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap text-xs text-slate-800">
                    {logs.map(formatLog).join("\n")}
                  </pre>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

