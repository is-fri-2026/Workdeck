/**
 * change-email: a signed-in user changes their own email (AC-20).
 * Role-agnostic, so the web app can reuse it.
 *
 * The current password is verified with a separate, sessionless sign-in, and
 * that check session is revoked at once. The email then changes through the
 * Admin API with email_confirm: true (there is no email provider). The Auth
 * trigger on_auth_user_synced copies the new email to profiles.email.
 *
 * Self-contained on purpose: no _shared imports. The request body is never
 * logged, so no password reaches the logs.
 */
import { withSupabase } from "npm:@supabase/server@1";
import { resolveEnv } from "npm:@supabase/server@1/core";
import { z } from "npm:zod@4";

const STATUS: Record<string, number> = {
  invalid_input: 400,
  wrong_password: 403,
  not_authorized: 403,
  method_not_allowed: 405,
  email_exists: 409,
  same_email: 422,
  rate_limited: 429,
  unexpected: 500,
};

function fail(code: string): Response {
  return Response.json({ code }, { status: STATUS[code] ?? 400 });
}

const body = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  // Bcrypt reads at most 72 bytes, so longer passwords are refused.
  current_password: z.string().min(1).max(72),
});

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    try {
      if (req.method !== "POST") return fail("method_not_allowed");

      let raw: unknown;
      try {
        raw = await req.json();
      } catch {
        return fail("invalid_input");
      }
      const parsed = body.safeParse(raw);
      if (!parsed.success) return fail("invalid_input");
      const { email, current_password } = parsed.data;

      const actorId = ctx.userClaims!.id;
      const admin = ctx.supabaseAdmin;

      // Only an active account that has already set its own password.
      const { data: profile, error: profileError } = await admin
        .from("profiles")
        .select("must_change_password, deactivated_at")
        .eq("id", actorId)
        .maybeSingle();
      if (profileError) {
        console.error("Profile read failed:", profileError.message);
        return fail("unexpected");
      }
      if (!profile || profile.deactivated_at !== null || profile.must_change_password) {
        return fail("not_authorized");
      }

      const { data: userData, error: userError } = await admin.auth.admin.getUserById(actorId);
      if (userError || !userData.user) {
        console.error("Auth user read failed:", userError?.message);
        return fail("unexpected");
      }
      const currentEmail = userData.user.email?.toLowerCase() ?? "";
      if (!currentEmail) return fail("unexpected");
      if (currentEmail === email) return fail("same_email");

      const { data: env, error: envError } = resolveEnv();
      const apikey = env?.publishableKeys.default ?? Object.values(env?.publishableKeys ?? {})[0];
      if (envError || !env || !apikey) {
        console.error("change-email is missing its project settings");
        return fail("unexpected");
      }

      // Sessionless password check against the caller's own current email.
      const check = await fetch(`${env.url}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers: { apikey, "Content-Type": "application/json" },
        body: JSON.stringify({ email: currentEmail, password: current_password }),
      });
      const checkBody = (await check.json().catch(() => ({}))) as {
        access_token?: string;
        error_code?: string;
      };
      if (!check.ok) {
        if (check.status === 429 || checkBody.error_code === "over_request_rate_limit") {
          return fail("rate_limited");
        }
        if (checkBody.error_code === "invalid_credentials") return fail("wrong_password");
        console.error("Password check failed:", check.status, checkBody.error_code);
        return fail("unexpected");
      }
      // Revoke the check session so it does not outlive this request.
      if (checkBody.access_token) {
        const { error: revokeError } = await admin.auth.admin.signOut(
          checkBody.access_token,
          "local",
        );
        if (revokeError) console.error("Check session revoke failed:", revokeError.message);
      }

      // Whether another account of any role or state uses the address. profiles.email mirrors
      // auth.users.email. Null when the lookup itself failed.
      const emailTaken = async (): Promise<boolean | null> => {
        const { data, error } = await admin
          .from("profiles")
          .select("id")
          .eq("email", email)
          .neq("id", actorId)
          .limit(1);
        if (error) {
          console.error("Email lookup failed:", error.message);
          return null;
        }
        return data.length > 0;
      };

      // For a taken address updateUserById answers 500 with no error code (a duplicate key on
      // auth.users), so look first. Runs after the password check, so only a caller who knows
      // the account's password can learn that an address is taken.
      const taken = await emailTaken();
      if (taken === null) return fail("unexpected");
      if (taken) return fail("email_exists");

      const { error: updateError } = await admin.auth.admin.updateUserById(actorId, {
        email,
        email_confirm: true,
      });
      if (updateError) {
        const code = (updateError as { code?: string }).code;
        if (code === "email_exists" || code === "user_already_exists") return fail("email_exists");
        if (code === "email_address_invalid" || code === "validation_failed") {
          return fail("invalid_input");
        }
        // Another account can claim the address between the lookup and the update, and that
        // duplicate key also comes back without a code, so look again before giving up.
        if (await emailTaken()) return fail("email_exists");
        console.error("Email update failed:", code);
        return fail("unexpected");
      }

      return Response.json({ email });
    } catch (error) {
      console.error("change-email failed:", error instanceof Error ? error.message : error);
      return fail("unexpected");
    }
  }),
};
