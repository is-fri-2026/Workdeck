"use server";

import { redirect } from "next/navigation";
import { resolveWebAccess } from "@/lib/access";
import { requirePasswordChange } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { invokeFunction } from "@/lib/functions";
import { createClient } from "@/lib/supabase/server";
import { changePasswordSchema, type ChangePasswordValues } from "./schema";

/**
 * Replaces the temporary password through the change-password Edge Function,
 * which also writes the log entry (decision 22). On success it redirects to
 * the account's home. Otherwise it returns the message to show.
 */
export async function changePassword(values: ChangePasswordValues): Promise<{ error: string }> {
  const profile = await requirePasswordChange();

  const parsed = changePasswordSchema.safeParse(values);
  if (!parsed.success) return { error: "Check the new password and try again." };

  const supabase = await createClient();
  const { error } = await invokeFunction<{ user_id: string }>(supabase, "change-password", {
    password: parsed.data.password,
  });
  if (error) return { error: errorMessage(error.code) };

  // The password is now permanent, so the account goes to its own home.
  const access = resolveWebAccess({ ...profile, must_change_password: false });
  redirect(access.allow ? access.home : "/login");
}
