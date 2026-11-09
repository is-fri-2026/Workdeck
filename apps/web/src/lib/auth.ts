import { redirect } from "next/navigation";
import { cache } from "react";
import { resolveWebAccess, type DenyReason } from "@/lib/access";
import type { Database, Tables } from "@/lib/database.types";
import { createClient } from "@/lib/supabase/server";

type AppRole = Database["public"]["Enums"]["app_role"];

export type Profile = Pick<
  Tables<"profiles">,
  | "id"
  | "role"
  | "company_id"
  | "full_name"
  | "email"
  | "must_change_password"
  | "deactivated_at"
>;

const PROFILE_COLUMNS =
  "id, role, company_id, full_name, email, must_change_password, deactivated_at";

/**
 * The signed-in caller and their own `profiles` row, read through RLS.
 * Returns null when there is no valid session. `profile` is null when the
 * account has no profile row.
 */
export const getCurrentProfile = cache(
  async (): Promise<{ userId: string; profile: Profile | null } | null> => {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims.sub;
    if (!userId) return null;

    const { data: profile, error } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .maybeSingle();
    // A failed read is not a missing profile, so it must not sign anyone out.
    if (error) throw new Error(`Could not read the profile: ${error.message}`);

    return { userId, profile };
  },
);

/** The forced sign-out route, which shows the matching message on /login. */
export function signOutPath(reason: DenyReason) {
  return `/sign-out?reason=${reason}`;
}

/**
 * Where the current visitor belongs: null when signed out, otherwise their
 * home, or a forced sign-out for an account that cannot use the web app.
 */
export async function getSignedInRedirect(): Promise<string | null> {
  const session = await getCurrentProfile();
  if (!session) return null;

  const access = resolveWebAccess(session.profile);
  return access.allow ? access.home : signOutPath(access.reason);
}

/**
 * Every protected page and Server Action calls this first, because a layout
 * does not re-render on every client navigation (Tech.md 7.2). An account
 * with a temporary password is sent to change it before anything else (AC-3).
 */
export const requireRole = cache(async (role: AppRole): Promise<Profile> => {
  const session = await getCurrentProfile();
  if (!session) redirect("/login");

  const { profile } = session;
  const access = resolveWebAccess(profile);
  if (!access.allow) redirect(signOutPath(access.reason));
  if (access.home === "/change-password") redirect("/change-password");

  // An allowed account always has a profile, so only the role check matters.
  if (!profile || profile.role !== role) redirect(access.home);

  return profile;
});

/**
 * Guards `/change-password` and its Server Action: only an account that still
 * has a temporary password may use them. Everyone else goes to their home.
 */
export const requirePasswordChange = cache(async (): Promise<Profile> => {
  const session = await getCurrentProfile();
  if (!session) redirect("/login");

  const { profile } = session;
  const access = resolveWebAccess(profile);
  if (!access.allow) redirect(signOutPath(access.reason));
  if (!profile || access.home !== "/change-password") redirect(access.home);

  return profile;
});
