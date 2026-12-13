"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { invokeFunction } from "@/lib/functions";
import { createClient } from "@/lib/supabase/server";
import {
  changeEmailSchema,
  changeOwnPasswordSchema,
  type ChangeEmailValues,
  type ChangeOwnPasswordValues,
} from "./schema";

export type ProfileActionResult = { ok: true } | { ok: false; error: string };

const INVALID_FORM = "Some details are not valid. Check the form and try again.";

/** Changes the manager's own email through `change-email`, after the current password is checked (A-78). */
export async function changeEmail(values: ChangeEmailValues): Promise<ProfileActionResult> {
  await requireRole("manager");

  const parsed = changeEmailSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: INVALID_FORM };

  const supabase = await createClient();
  const { error } = await invokeFunction<{ email: string }>(supabase, "change-email", {
    email: parsed.data.email,
    current_password: parsed.data.current_password,
  });
  if (error) return { ok: false, error: errorMessage(error.code, error) };

  // The header and the account card show the email.
  revalidatePath("/profile", "layout");
  return { ok: true };
}

/** Changes the manager's own password through `change-own-password`, which also logs it (A-79, A-80). */
export async function changePassword(values: ChangeOwnPasswordValues): Promise<ProfileActionResult> {
  await requireRole("manager");

  const parsed = changeOwnPasswordSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: INVALID_FORM };

  const supabase = await createClient();
  const { error } = await invokeFunction<{ user_id: string }>(supabase, "change-own-password", {
    current_password: parsed.data.current_password,
    new_password: parsed.data.new_password,
  });
  if (error) {
    // The shared message for this code talks about a temporary password.
    if (error.code === "same_password") {
      return { ok: false, error: "Choose a password that is different from your current one." };
    }
    return { ok: false, error: errorMessage(error.code) };
  }

  return { ok: true };
}
