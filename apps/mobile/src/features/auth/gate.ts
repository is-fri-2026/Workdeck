import type { Database } from '@/lib/database.types';
import type { SignOutReason } from '@/lib/errors';

export type GateProfile = Pick<
  Database['public']['Tables']['profiles']['Row'],
  'id' | 'role' | 'full_name' | 'must_change_password' | 'deactivated_at'
>;

export type GateResult =
  | { route: 'sign-in'; signOutReason?: SignOutReason }
  | { route: 'change-password'; signOutReason?: undefined }
  | { route: 'main'; signOutReason?: undefined };

// Order matters: role and deactivation run before the temporary-password check,
// so a manager never sees the mobile change-password screen (AC-2).
export function resolveGate(hasSession: boolean, profile: GateProfile | null): GateResult {
  if (!hasSession) return { route: 'sign-in' };
  if (!profile) return { route: 'sign-in', signOutReason: 'no_profile' };
  if (profile.deactivated_at) return { route: 'sign-in', signOutReason: 'deactivated' };
  if (profile.role !== 'technician') return { route: 'sign-in', signOutReason: 'not_technician' };
  if (profile.must_change_password) return { route: 'change-password' };
  return { route: 'main' };
}
