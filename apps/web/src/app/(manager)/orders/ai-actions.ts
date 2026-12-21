"use server";

import { APICallError, LoadAPIKeyError, RetryError } from "ai";
import { z } from "zod";
import { draftWorkOrder } from "@/lib/ai/agent";
import { AI_TEXT_MAX, AI_TEXT_MIN, type OrderProposal } from "@/lib/ai/schemas";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "./actions";

/*
 * AI order drafting (MGR-19, Tech.md 7.6). This action only reads: it returns
 * a proposal, and the order is saved later by createWorkOrder, when the
 * manager clicks Create order (A-48). So it revalidates nothing.
 */

const AI_BUSY = "AI is busy right now. Try again in a minute or fill in the form manually.";
const AI_UNAVAILABLE = "AI drafting is not available. Fill in the form manually.";
const AI_TIMEOUT = "AI took too long to answer. Try again or fill in the form manually.";
const AI_FAILED = "AI could not draft this order. Try again or fill in the form manually.";

const draftInput = z.object({
  text: z.string().trim().min(AI_TEXT_MIN).max(AI_TEXT_MAX),
  technicianId: z.guid().optional(),
});

/** 429 is the free tier's limit, and 503 is Gemini's "high demand". Both pass with time. */
function isBusy(error: unknown): boolean {
  if (APICallError.isInstance(error)) return error.statusCode === 429 || error.statusCode === 503;
  if (RetryError.isInstance(error)) return isBusy(error.lastError);
  return false;
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

/** The English message for a failed draft. The manual form always works (A-56). */
function draftErrorMessage(error: unknown): string {
  if (LoadAPIKeyError.isInstance(error)) return AI_UNAVAILABLE;
  if (isBusy(error)) return AI_BUSY;
  if (isTimeout(error)) return AI_TIMEOUT;
  return AI_FAILED;
}

export async function draftOrderWithAi(input: {
  text: string;
  technicianId?: string;
}): Promise<ActionResult<OrderProposal>> {
  const profile = await requireRole("manager");

  const parsed = draftInput.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: `Describe the job in ${AI_TEXT_MIN} to ${AI_TEXT_MAX.toLocaleString("en")} characters.` };
  }
  if (!profile.company_id) return { ok: false, error: AI_FAILED };

  const supabase = await createClient();
  try {
    const proposal = await draftWorkOrder({
      supabase,
      companyId: profile.company_id,
      text: parsed.data.text,
      technicianId: parsed.data.technicianId,
      now: new Date(),
    });
    return { ok: true, data: proposal };
  } catch (error) {
    // The description is not logged, only what went wrong.
    console.error("AI order draft failed:", error instanceof Error ? `${error.name}: ${error.message}` : error);
    return { ok: false, error: draftErrorMessage(error) };
  }
}
