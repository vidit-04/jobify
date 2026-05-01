import { z } from "zod";

export const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(64),
});

export const fetchJobsSchema = z.object({
  query: z.string().min(2).max(100),
  location: z.string().min(2).max(100).optional(),
  page: z.number().int().positive().max(5).default(1),
});

export const salaryFilterSchema = z.object({
  minSalary: z.coerce.number().int().nonnegative().optional(),
  maxSalary: z.coerce.number().int().nonnegative().optional(),
  role: z.string().min(1).optional(),
  minMatchScore: z.coerce.number().int().min(0).max(100).optional(),
  maxExperienceYears: z.coerce.number().int().nonnegative().optional(),
  status: z
    .enum(["saved", "ready", "applied", "interview", "rejected"])
    .optional(),
});

export const updateStatusSchema = z.object({
  jobId: z.string().min(1),
  status: z.enum(["saved", "ready", "applied", "interview", "rejected"]),
  notes: z.string().max(1200).optional(),
});

export const aiInputSchema = z.object({
  jobId: z.string().min(1),
});

export const outreachSchema = z.object({
  jobId: z.string().min(1),
  recruiterName: z.string().optional(),
  type: z.enum(["email", "linkedin"]).default("email"),
  sendEmail: z.boolean().optional(),
  toEmail: z.email().optional(),
});

export const outreachSendSchema = z.object({
  jobId: z.string().min(1),
  outreachMessageId: z.string().min(1),
  recipient: z.email(),
});

export const assistApplySchema = z.object({
  jobId: z.string().min(1),
  fullName: z.string().min(2).max(120),
  email: z.email(),
  phone: z.string().min(8).max(20).optional(),
});
