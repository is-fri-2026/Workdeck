/**
 * change-password: the first sign-in with a temporary password (AC-3, AD-15).
 * The caller sets a new password without the current one (decision 21).
 *
 * The password changes through Auth's own user endpoint with the caller's
 * token, not the Admin API. Checked on 2026-11-08: the Admin API ends every
 * session of the user, including this one, while the user endpoint keeps the
 * current session, ends the others, and refuses the temporary password itself
 * (same_password). The Auth trigger then clears must_change_password, and
 * this function logs a manager's change (decision 22), because a trigger
 * cannot tell it apart from an administrator's reset.
 */
import { withSupabase } from "npm:@supabase/server@1";
import { extractCredentials, resolveEnv } from "npm:@supabase/server@1/core";
import {
  authErrorCode,
  databaseErrorCode,
  errorResponse,
  handle,
  json,
  readJson,
} from "../_shared/http.ts";
import { changePasswordBody } from "../_shared/schemas.ts";

export default {
  fetch: withSupabase({ auth: "user" }, (req, ctx) =>
    handle("change-password", async () => {
      if (req.method !== "POST") return errorResponse("method_not_allowed");

      const parsed = changePasswordBody.safeParse(await readJson(req));
      if (!parsed.success) return errorResponse("invalid_input");

      const actorId = ctx.userClaims!.id;
      const admin = ctx.supabaseAdmin;

      // Only an active account that still has a temporary password may use this.
      const { data: profile, error: profileError } = await admin
        .from("profiles")
        .select("must_change_password, deactivated_at")
        .eq("id", actorId)
        .maybeSingle();
      if (profileError) {
        console.error("Profile read failed:", profileError.message);
        return errorResponse("unexpected");
      }
      if (!profile || profile.deactivated_at !== null || !profile.must_change_password) {
        return errorResponse("not_authorized");
      }

      // withSupabase has verified this token, so it is the caller's own session.
      const { token } = extractCredentials(req);
      const { data: env, error: envError } = resolveEnv();
      const apikey = env?.publishableKeys.default ?? Object.values(env?.publishableKeys ?? {})[0];
      if (!token || envError || !env || !apikey) {
        console.error("change-password is missing its token or project settings");
        return errorResponse("unexpected");
      }

      const response = await fetch(`${env.url}/auth/v1/user`, {
        method: "PUT",
        headers: {
          apikey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: parsed.data.password }),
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

      const { error: logError } = await admin.rpc("account_log_password_changed", {
        p_actor_id: actorId,
      });
      if (logError) {
        console.error("account_log_password_changed failed:", logError.message);
        return errorResponse(databaseErrorCode(logError));
      }

      return json({ user_id: actorId });
    }),
  ),
};
