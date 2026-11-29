import { FunctionsHttpError, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/** The error body an Edge Function returns: a stable code, sometimes with details. */
export type FunctionError = {
  code: string;
  email?: string;
};

export type FunctionResult<T> = { data: T; error: null } | { data: null; error: FunctionError };

/**
 * Calls an Edge Function with the caller's session and reads `{ code }` from
 * a failed response (Tech.md 6.2). Any other failure becomes `unexpected`.
 */
export async function invokeFunction<T>(
  supabase: SupabaseClient<Database>,
  name: string,
  body: Record<string, unknown>,
): Promise<FunctionResult<T>> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });
  if (!error) return { data: data as T, error: null };

  if (error instanceof FunctionsHttpError) {
    try {
      const payload: unknown = await error.context.json();
      if (payload && typeof payload === "object" && "code" in payload) {
        const { code, email } = payload as { code: unknown; email?: unknown };
        if (typeof code === "string") {
          return {
            data: null,
            error: { code, email: typeof email === "string" ? email : undefined },
          };
        }
      }
    } catch {
      // The body was not JSON, so the code below applies.
    }
  }

  return { data: null, error: { code: "unexpected" } };
}
