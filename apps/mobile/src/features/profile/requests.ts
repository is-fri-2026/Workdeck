import { createClient, FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { changeEmailErrorMessage, ownPasswordErrorMessage } from '@/lib/errors';
import { supabase, supabasePublishableKey, supabaseUrl } from '@/lib/supabase';

// Separate client for the current-password check: it never stores a session and has its
// own storage key, so signing in here cannot touch the technician's real session.
const checkClient = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storageKey: 'workdeck-password-check',
  },
});

// Returns an error message, or null on success.
export async function changeOwnPassword(input: {
  email: string;
  currentPassword: string;
  newPassword: string;
}): Promise<string | null> {
  const { error: checkError } = await checkClient.auth.signInWithPassword({
    email: input.email,
    password: input.currentPassword,
  });
  if (checkError) return ownPasswordErrorMessage(checkError);
  // Revoke the check session right away.
  await checkClient.auth.signOut({ scope: 'local' }).catch(() => {});

  // current_password is enforced by the server once "Require current password when
  // changing password" is turned on in Supabase Auth.
  const { error } = await supabase.auth.updateUser({
    password: input.newPassword,
    current_password: input.currentPassword,
  });
  return error ? ownPasswordErrorMessage(error) : null;
}

// Calls the `change-email` Edge Function. Returns an error message, or null on success.
export async function requestEmailChange(input: {
  email: string;
  currentPassword: string;
}): Promise<string | null> {
  const { error } = await supabase.functions.invoke('change-email', {
    body: { email: input.email, current_password: input.currentPassword },
  });
  if (!error) return null;
  if (error instanceof FunctionsFetchError) return changeEmailErrorMessage(null, true);
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await error.context.json()) as { code?: string };
      return changeEmailErrorMessage(body.code ?? null);
    } catch {
      return changeEmailErrorMessage(null);
    }
  }
  return changeEmailErrorMessage(null);
}
