"use server";

import { redirect } from "next/navigation";
import { resolveWebAccess } from "@/lib/access";
import {
  ACCESS_DENIED_MESSAGES,
  SIGN_IN_FAILED,
  signInErrorMessage,
} from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { signInSchema, type SignInValues } from "./schema";

/**
 * Signs in with email and password. The server client sets the auth cookies
 * (Tech.md 7.3). On success it redirects to the account's home. Otherwise it
 * returns the message to show, and leaves no session behind.
 */
export async function signIn(values: SignInValues): Promise<{ error: string }> {
  const parsed = signInSchema.safeParse(values);
  if (!parsed.success) return { error: SIGN_IN_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: signInErrorMessage(error.code) };

  // The caller's own row, through RLS (profiles_select).
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, must_change_password, deactivated_at")
    .eq("id", data.user.id)
    .maybeSingle();

  const access = profileError ? null : resolveWebAccess(profile);
  if (!access?.allow) {
    // "local" keeps a technician's Android session alive (see sign-out/route.ts).
    await supabase.auth.signOut({ scope: "local" });
    return {
      error: access ? ACCESS_DENIED_MESSAGES[access.reason] : SIGN_IN_FAILED,
    };
  }

  redirect(access.home);
}
