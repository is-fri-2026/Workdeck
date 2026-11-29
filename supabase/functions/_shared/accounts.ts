import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

/**
 * Removes Auth users created earlier in a request that then failed. Returns
 * the IDs that could not be removed. Such a user has no profile, so it cannot
 * sign in to anything (`not_available`), and the error response names it.
 */
export async function deleteUsers(admin: SupabaseClient, userIds: string[]): Promise<string[]> {
  const leftover: string[] = [];
  for (const userId of userIds) {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      console.error(`Could not remove the Auth user ${userId}:`, error.message);
      leftover.push(userId);
    }
  }
  return leftover;
}

/** Extra fields for an error response after a cleanup attempt. */
export function cleanupDetails(leftover: string[]): Record<string, unknown> {
  return leftover.length > 0 ? { leftover_user_ids: leftover } : {};
}
