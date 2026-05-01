"use client";

import { useMemo, useState } from "react";
import { JOB_ROLES } from "@/lib/jobs/roles";

type Profile = {
  roles: string[];
  experienceYears: number;
  skills: string[];
};

export function ProfileSetup({
  initialProfile,
  onSaved,
}: {
  initialProfile?: Profile | null;
  onSaved: (profile: Profile) => void;
}) {
  const [roles, setRoles] = useState<string[]>(initialProfile?.roles ?? []);
  const [experienceYears, setExperienceYears] = useState<number>(initialProfile?.experienceYears ?? 0);
  const [skillsText, setSkillsText] = useState<string>((initialProfile?.skills ?? []).join(", "));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const skills = useMemo(
    () =>
      skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [skillsText],
  );

  const toggleRole = (key: string) => {
    setRoles((prev) => (prev.includes(key) ? prev.filter((r) => r !== key) : [...prev, key]));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roles, experienceYears, skills }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ? JSON.stringify(data.error) : "Failed to save profile");
        return;
      }
      onSaved(data.profile as Profile);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-md">
      <h2 className="text-lg font-semibold text-slate-900">Complete your profile first</h2>
      <p className="mt-1 text-sm text-slate-600">
        We use this to filter jobs, compute match score, and prevent AI from inventing details.
      </p>

      <div className="mt-4">
        <p className="text-sm font-medium text-slate-900">Target roles</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {JOB_ROLES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => toggleRole(r.key)}
              className={`rounded-full border px-3 py-1 text-sm ${
                roles.includes(r.key)
                  ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-900">Experience (years)</span>
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            type="number"
            min={0}
            max={60}
            value={experienceYears}
            onChange={(e) => setExperienceYears(Number(e.target.value))}
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-900">Skills (comma-separated)</span>
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            placeholder="react, node, mongodb, prisma"
          />
        </label>
      </div>

      {error ? <p className="mt-3 text-sm text-red-600">{error}</p> : null}

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving || roles.length === 0}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save profile"}
        </button>
        <p className="text-xs text-slate-500">You must select at least 1 role.</p>
      </div>
    </div>
  );
}

