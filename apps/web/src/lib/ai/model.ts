import { google } from "@ai-sdk/google";

/*
 * The Gemini model for AI order drafting (A-56, Tech.md 7.6). The key comes
 * from GOOGLE_GENERATIVE_AI_API_KEY and stays on the server. GEMINI_MODEL
 * picks another model when the default is not on the free tier.
 */

export const DEFAULT_GEMINI_MODEL = "gemini-flash-latest";

export function draftingModel() {
  return google(process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL);
}
