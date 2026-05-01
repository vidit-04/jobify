export function resumePrompt(jobDescription: string, profile?: string): string {
  return `You are an expert ATS resume writer.
Goal: Produce a role-specific resume with ATS compatibility score target >= 90.

Hard rules:
- Never invent skills, certifications, or experience.
- Only use profile data provided below.
- Extract high-value keywords from job description and reuse them naturally.
- Keep it concise, bullet-heavy, and realistic.
- Output in plain text with sections:
  1) Summary
  2) Skills (only from profile)
  3) Experience bullets (achievement + impact)
  4) Projects

Candidate profile:
${profile || "No extra profile provided. Keep generic and conservative."}

Job description:
${jobDescription}`;
}

export function coverLetterPrompt(jobDescription: string, profile?: string): string {
  return `Write a job-specific cover letter in under 220 words.
Tone: concise, confident, and specific.
Hard rules:
- No fake claims.
- Use only profile-backed skills and experience.
- Mention exact role needs from the job description with concrete alignment.
- Avoid generic filler lines.

Candidate profile:
${profile || "No extra profile provided."}

Job description:
${jobDescription}`;
}

export function outreachPrompt(
  jobDescription: string,
  recruiterName?: string,
  company?: string,
): string {
  return `Generate a concise recruiter outreach message (110 words max).
${recruiterName ? `Recruiter name: ${recruiterName}` : "Recruiter name unknown."}
${company ? `Company: ${company}` : "Company unknown."}

Rules:
- Friendly and professional.
- Ask for a brief conversation.
- Mention 2-3 specific role-keyword alignments from the job description.
- Never exaggerate or invent skills.

Job description:
${jobDescription}`;
}
