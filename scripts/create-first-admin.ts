/**
 * Creates the first system administrator, or resets that administrator's
 * password if the account already exists (PRD section 5, A-18, A-20).
 *
 * Run from the repository root:
 *   pnpm tsx --env-file=.env.local scripts/create-first-admin.ts
 *
 * Reads SUPABASE_URL, SUPABASE_SECRET_KEY, ADMIN_EMAIL, and ADMIN_PASSWORD
 * from the root .env.local, which Git ignores. The secret key never leaves
 * this script.
 */
import { createClient } from "@supabase/supabase-js";

const FULL_NAME = "System Administrator";

function readEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`${name} is missing from the root .env.local.`);
  }
  return value;
}

async function main(): Promise<void> {
  const url = readEnv("SUPABASE_URL").trim();
  const secretKey = readEnv("SUPABASE_SECRET_KEY").trim();
  // Supabase Auth stores email addresses in lower case.
  const email = readEnv("ADMIN_EMAIL").trim().toLowerCase();
  const password = readEnv("ADMIN_PASSWORD");

  const supabase = createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: existing, error: lookupError } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "system_admin")
    .eq("email", email)
    .maybeSingle();
  if (lookupError) {
    throw new Error(`Could not read profiles: ${lookupError.message}`);
  }

  if (existing) {
    // A-18: re-running the script resets the password.
    const { error: updateError } = await supabase.auth.admin.updateUserById(
      existing.id,
      { password },
    );
    if (updateError) {
      throw new Error(`Could not reset the password: ${updateError.message}`);
    }

    // The Auth trigger already clears the flag on a password change. Setting
    // it here keeps A-20 true even if the password did not change.
    const { error: flagError } = await supabase
      .from("profiles")
      .update({ must_change_password: false })
      .eq("id", existing.id);
    if (flagError) {
      throw new Error(`Could not update the profile: ${flagError.message}`);
    }

    console.log(`Reset the password for ${email}. No new account was created.`);
    return;
  }

  const { data: created, error: createError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
  if (createError) {
    throw new Error(
      `Could not create the Auth user (${createError.code ?? "unknown"}): ${createError.message}`,
    );
  }

  const userId = created.user.id;
  const { error: insertError } = await supabase.from("profiles").insert({
    id: userId,
    role: "system_admin",
    company_id: null,
    full_name: FULL_NAME,
    email,
    // A-20: the first administrator's password is permanent.
    must_change_password: false,
  });

  if (insertError) {
    // A user with no profile sees no data, but remove it so a re-run starts clean.
    const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);
    const cleanup = deleteError
      ? `The Auth user ${userId} could not be removed: ${deleteError.message}`
      : "The Auth user was removed.";
    throw new Error(
      `Could not create the profile: ${insertError.message}. ${cleanup}`,
    );
  }

  console.log(`Created the system administrator ${email} (${userId}).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
