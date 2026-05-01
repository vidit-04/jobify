"use client";

import { useEffect, useMemo, useState } from "react";
import { DebugPanel } from "@/components/debug-panel";

type DetailResponse = {
  job: {
    id: string;
    title: string;
    company: string;
    location?: string | null;
    salaryMin?: number | null;
    salaryMax?: number | null;
    applyUrl?: string | null;
    description?: string | null;
  };
  latest: {
    resume: { id: string; content: string; pdfPath?: string | null; createdAt: string } | null;
    coverLetter: { id: string; content: string; createdAt: string } | null;
    outreachEmail: { id: string; content: string; createdAt: string } | null;
    outreachLinkedIn: { id: string; content: string; createdAt: string } | null;
  };
  versions: {
    resume: { id: string; createdAt: string; pdfPath?: string | null; content: string }[];
    coverLetter: { id: string; createdAt: string; content: string }[];
    outreach: { id: string; createdAt: string; type: string; content: string }[];
  };
};

function salaryLabel(job: DetailResponse["job"]): string {
  if (!job.salaryMin && !job.salaryMax) return "Not disclosed";
  if (job.salaryMin && job.salaryMax) return `$${job.salaryMin} - $${job.salaryMax}`;
  return `$${job.salaryMin || job.salaryMax}`;
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
}

export function JobDetailModal({
  jobId,
  open,
  onClose,
}: {
  jobId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const [data, setData] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumeVersionId, setResumeVersionId] = useState<string>("");
  const [coverVersionId, setCoverVersionId] = useState<string>("");
  const [outreachVersionId, setOutreachVersionId] = useState<string>("");
  const [recipient, setRecipient] = useState<string>("");

  const load = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/jobs/${id}/detail`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error ?? "Failed to load job");
      setData(j as DetailResponse);
      const detail = j as DetailResponse;
      setResumeVersionId(detail.versions.resume[0]?.id ?? "");
      setCoverVersionId(detail.versions.coverLetter[0]?.id ?? "");
      setOutreachVersionId(detail.versions.outreach[0]?.id ?? "");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !jobId) return;
    // Avoid synchronous setState inside effect per eslint rule.
    queueMicrotask(() => {
      void load(jobId);
    });
  }, [open, jobId]);

  const job = data?.job;
  const selectedResume = useMemo(
    () => data?.versions.resume.find((v) => v.id === resumeVersionId) ?? data?.versions.resume[0],
    [data, resumeVersionId],
  );
  const selectedCover = useMemo(
    () => data?.versions.coverLetter.find((v) => v.id === coverVersionId) ?? data?.versions.coverLetter[0],
    [data, coverVersionId],
  );
  const selectedOutreach = useMemo(
    () => data?.versions.outreach.find((v) => v.id === outreachVersionId) ?? data?.versions.outreach[0],
    [data, outreachVersionId],
  );

  const generatePdf = async () => {
    if (!jobId) return;
    const res = await fetch("/api/resume/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId }),
    });
    const j = await res.json();
    if (!res.ok) {
      alert(j?.error ?? "Failed to generate PDF");
      return;
    }
    window.open(j.pdfUrl, "_blank");
    await load(jobId);
  };

  const sendEmail = async () => {
    if (!jobId || !selectedOutreach?.id || !recipient) return;
    const res = await fetch("/api/outreach/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jobId,
        outreachMessageId: selectedOutreach.id,
        recipient,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      alert(j?.error ?? "Failed to send email");
      return;
    }
    alert("Email sent.");
    await load(jobId);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[90vh] w-full max-w-5xl overflow-auto rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-100 p-5">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">{job?.title ?? "Job detail"}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {job?.company ?? ""} • {job?.location ?? "Location not specified"} • {job ? salaryLabel(job) : ""}
            </p>
            {job?.applyUrl ? (
              <a className="mt-2 inline-block text-sm text-indigo-700 underline" href={job.applyUrl} target="_blank" rel="noreferrer">
                Open apply URL
              </a>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Apply URL missing (Assist Apply disabled)</p>
            )}
          </div>
          <button
            type="button"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="p-5">
          {loading ? <p className="text-sm text-slate-600">Loading…</p> : null}
          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          {job?.description ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-900">Job description</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{job.description}</p>
            </div>
          ) : null}

          <div className="mt-5 grid grid-cols-1 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">Resume</p>
                <div className="flex items-center gap-2">
                  <select
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                    value={resumeVersionId}
                    onChange={(e) => setResumeVersionId(e.target.value)}
                  >
                    {data?.versions.resume.map((v) => (
                      <option key={v.id} value={v.id}>
                        {new Date(v.createdAt).toLocaleString()}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    onClick={() => copy(selectedResume?.content ?? "")}
                    disabled={!selectedResume?.content}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                    onClick={generatePdf}
                  >
                    Download PDF
                  </button>
                </div>
              </div>
              {selectedResume?.content ? (
                <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                  {selectedResume.content}
                </pre>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Not generated yet.</p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">Cover letter</p>
                <div className="flex items-center gap-2">
                  <select
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                    value={coverVersionId}
                    onChange={(e) => setCoverVersionId(e.target.value)}
                  >
                    {data?.versions.coverLetter.map((v) => (
                      <option key={v.id} value={v.id}>
                        {new Date(v.createdAt).toLocaleString()}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    onClick={() => copy(selectedCover?.content ?? "")}
                    disabled={!selectedCover?.content}
                  >
                    Copy
                  </button>
                </div>
              </div>
              {selectedCover?.content ? (
                <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                  {selectedCover.content}
                </pre>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Not generated yet.</p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">Cold email / outreach</p>
                <div className="flex items-center gap-2">
                  <select
                    className="rounded border border-slate-300 px-2 py-1 text-xs"
                    value={outreachVersionId}
                    onChange={(e) => setOutreachVersionId(e.target.value)}
                  >
                    {data?.versions.outreach.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.type} • {new Date(v.createdAt).toLocaleString()}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    onClick={() => copy(selectedOutreach?.content ?? "")}
                    disabled={!selectedOutreach?.content}
                  >
                    Copy
                  </button>
                </div>
              </div>
              {selectedOutreach?.content ? (
                <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                  {selectedOutreach.content}
                </pre>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Not generated yet.</p>
              )}
              <div className="mt-3 flex items-center gap-2">
                <input
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="recipient@domain.com"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                />
                <button
                  type="button"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  onClick={sendEmail}
                  disabled={!selectedOutreach?.id || !recipient}
                >
                  Send Email
                </button>
              </div>
            </div>
          </div>

          {jobId ? <DebugPanel jobId={jobId} /> : null}
        </div>
      </div>
    </div>
  );
}

