import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { changePasswordErrorMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

// Calls the deployed `change-password` Edge Function. Returns an error message,
// or null on success.
export async function requestPasswordChange(password: string): Promise<string | null> {
  const { error } = await supabase.functions.invoke('change-password', { body: { password } });
  if (!error) return null;
  if (error instanceof FunctionsFetchError) return changePasswordErrorMessage(null, true);
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { code?: string };
      return changePasswordErrorMessage(body.code ?? null);
    } catch {
      return changePasswordErrorMessage(null);
    }
  }
  return changePasswordErrorMessage(null);
}
