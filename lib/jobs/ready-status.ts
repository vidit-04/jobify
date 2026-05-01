export type JobReadyStatus = "NOT_READY" | "PARTIAL" | "READY";

export function computeReadyStatus(input: { hasResume: boolean; hasCoverLetter: boolean }): JobReadyStatus {
  if (input.hasResume && input.hasCoverLetter) return "READY";
  if (input.hasResume || input.hasCoverLetter) return "PARTIAL";
  return "NOT_READY";
}

