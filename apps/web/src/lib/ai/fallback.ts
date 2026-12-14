import {
  APICallError,
  LoadAPIKeyError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  RetryError,
  type LanguageModel,
} from "ai";
import { draftingModel } from "./model";

/*
 * Tries the drafting models in turn (Tech.md 7.6). A model that fails is
 * tried last for a while, so the next draft starts with one that answers.
 */

/** How long a model that failed waits behind the others. */
export const COOLDOWN_MS = 2 * 60_000;

/** When each model last failed, by id. It lasts as long as the server process. */
const failedAt = new Map<string, number>();

/** Whether another model may succeed where this one failed. A missing or refused key fails for every model. */
export function shouldTryNextModel(error: unknown): boolean {
  if (LoadAPIKeyError.isInstance(error)) return false;
  if (RetryError.isInstance(error)) return shouldTryNextModel(error.lastError);
  // Busy, over the limit, removed, or a request this model does not accept.
  if (APICallError.isInstance(error)) return error.statusCode !== 401 && error.statusCode !== 403;
  if (NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error)) return true;
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

/** The ids, with the models that failed in the last COOLDOWN_MS moved to the end. Both groups keep the list order. */
export function orderModels(ids: readonly string[], failures: ReadonlyMap<string, number>, now: number): string[] {
  const cooling = (id: string) => {
    const at = failures.get(id);
    return at !== undefined && now - at < COOLDOWN_MS;
  };
  return [...ids.filter((id) => !cooling(id)), ...ids.filter(cooling)];
}

function describeError(error: unknown): string {
  if (APICallError.isInstance(error)) return `HTTP ${error.statusCode ?? "no response"}`;
  return error instanceof Error ? error.name : "unknown error";
}

/**
 * Runs one call on the first model that succeeds. Each attempt has its own
 * time limit, and none starts after `signal`, the limit for the whole draft,
 * has passed. When every model fails, the last error is thrown.
 */
export async function withModelFallback<T>(
  input: { ids: readonly string[]; signal: AbortSignal; attemptMs: number; task: string },
  run: (model: LanguageModel, abortSignal: AbortSignal) => Promise<T>,
): Promise<T> {
  const order = orderModels(input.ids, failedAt, Date.now());
  let lastError: unknown = new Error("No drafting model is configured.");

  for (const [index, id] of order.entries()) {
    const abortSignal = AbortSignal.any([input.signal, AbortSignal.timeout(input.attemptMs)]);
    try {
      const result = await run(draftingModel(id), abortSignal);
      failedAt.delete(id);
      if (index > 0) console.info(`AI ${input.task}: answered by ${id}.`);
      return result;
    } catch (error) {
      lastError = error;
      if (input.signal.aborted || !shouldTryNextModel(error)) throw error;
      failedAt.set(id, Date.now());
      const next = order[index + 1];
      console.warn(`AI ${input.task}: ${id} failed (${describeError(error)}). ${next ? `Trying ${next}.` : "No model left."}`);
    }
  }
  throw lastError;
}
