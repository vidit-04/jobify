import test from "node:test";
import assert from "node:assert/strict";
import { resumePrompt, coverLetterPrompt } from "../lib/ai/prompts.ts";

test("resume prompt enforces no hallucination", () => {
  const prompt = resumePrompt("Need Node.js and MongoDB experience", "Skills: Node.js, MongoDB");
  assert.equal(prompt.includes("Never invent skills"), true);
  assert.equal(prompt.includes("job description"), true);
});

test("cover letter prompt remains job-specific", () => {
  const prompt = coverLetterPrompt("Role requires TypeScript and REST APIs", "Skills: TypeScript");
  assert.equal(prompt.includes("Job description"), true);
  assert.equal(prompt.includes("No fake claims"), true);
});

