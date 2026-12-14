import { google } from "@ai-sdk/google";

/*
 * The Gemini models for AI order drafting (A-56, Tech.md 7.6), tried in this
 * order: when one is busy, slow, or gone, the next one drafts (fallback.ts).
 * The key comes from GOOGLE_GENERATIVE_AI_API_KEY and stays on the server.
 * GEMINI_MODELS, a comma-separated list, replaces the default list.
 */

export const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
] as const;

/** The model ids in a comma-separated list, trimmed, without blanks or repeats. */
export function parseModelList(value: string | undefined): string[] {
  const ids = (value ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return [...new Set(ids)];
}

export function draftingModelIds(): string[] {
  const ids = parseModelList(process.env.GEMINI_MODELS);
  return ids.length > 0 ? ids : [...DEFAULT_GEMINI_MODELS];
}

export function draftingModel(id: string) {
  return google(id);
}
