import OpenAI from "openai";

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

async function generateWithGeminiUrl(prompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
      cache: "no-store",
    },
  );
  if (!response.ok) return null;
  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
}

async function generateWithOpenAI(prompt: string): Promise<string | null> {
  if (!openai) return null;

  const response = await openai.responses.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4.1-mini",
    input: prompt,
    max_output_tokens: 700,
  });

  return response.output_text || null;
}

export async function generateText(prompt: string): Promise<string> {
  const geminiResult = await generateWithGeminiUrl(prompt);
  if (geminiResult) return geminiResult;

  const openAIResult = await generateWithOpenAI(prompt);
  if (openAIResult) return openAIResult;

  throw new Error("No AI provider configured. Set GEMINI_API_KEY or OPENAI_API_KEY.");
}
