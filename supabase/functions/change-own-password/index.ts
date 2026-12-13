/**
 * change-own-password: a signed-in user changes their own password in profile
 * settings (MGR-18, A-79). Unlike change-password, the account already has a
 * permanent password, so the current one is asked for first.
 *
 * The current password is verified with a separate, sessionless sign-in, and
 * that check session is revoked at once. The password then changes through
 * Auth's user endpoint with the caller's own token, so this session survives
 * (the Admin API would end it) and Auth refuses an unchanged password
 * (same_password). Finally the change is written to the activity log (A-80).
 *
 * The request body is never logged, so no password reaches the logs.
 */
import { withSupabase } from "npm:@supabase/server@1";
import { extractCredentials, resolveEnv } from "npm:@supabase/server@1/core";
import {
  authErrorCode,
  errorResponse,
  handle,
  json,
  readJson,
} from "../_shared/http.ts";
import { changeOwnPasswordBody } from "../_shared/schemas.ts";

export default {
  fetch: withSupabase({ auth: "user" }, (req, ctx) =>
    handle("change-own-password", async () => {
      if (req.method !== "POST") return errorResponse("method_not_allowed");

      const parsed = changeOwnPasswordBody.safeParse(await readJson(req));
      if (!parsed.success) return errorResponse("invalid_input");
      const { current_password, new_password } = parsed.data;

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
        return errorResponse("unexpected");
      }
      if (!profile || profile.deactivated_at !== null || profile.must_change_password) {
        return errorResponse("not_authorized");
      }

      const { data: userData, error: userError } = await admin.auth.admin.getUserById(actorId);
      const currentEmail = userData?.user?.email?.toLowerCase();
      if (userError || !currentEmail) {
        console.error("Auth user read failed:", userError?.message);
        return errorResponse("unexpected");
      }

      // withSupabase has verified this token, so it is the caller's own session.
      const { token } = extractCredentials(req);
      const { data: env, error: envError } = resolveEnv();
      const apikey = env?.publishableKeys.default ?? Object.values(env?.publishableKeys ?? {})[0];
      if (!token || envError || !env || !apikey) {
        console.error("change-own-password is missing its token or project settings");
        return errorResponse("unexpected");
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
          return errorResponse("rate_limited");
        }
        if (checkBody.error_code === "invalid_credentials") return errorResponse("wrong_password");
        console.error("Password check failed:", check.status, checkBody.error_code);
        return errorResponse("unexpected");
      }
      // Revoke the check session so it does not outlive this request.
      if (checkBody.access_token) {
        const { error: revokeError } = await admin.auth.admin.signOut(
          checkBody.access_token,
          "local",
        );
        if (revokeError) console.error("Check session revoke failed:", revokeError.message);
      }

      const response = await fetch(`${env.url}/auth/v1/user`, {
        method: "PUT",
        headers: {
          apikey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: new_password }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error_code?: string };
        if (body.error_code === "same_password") return errorResponse("same_password");
        const code = response.status === 401 || response.status === 403
          ? "not_authorized"
          : authErrorCode({ code: body.error_code });
        if (code === "unexpected") {
          console.error("Password update failed:", response.status, body.error_code);
        }
        return errorResponse(code);
      }

      // The password has changed, so a logging failure is only logged (A-80), as in change-password.
      const { error: logError } = await admin.rpc("account_log_password_changed", {
        p_actor_id: actorId,
      });
      if (logError) {
        console.error("account_log_password_changed failed:", logError.message);
      }

      return json({ user_id: actorId });
    }),
  ),
};
