/**
 * reset-password: the administrator gives a manager, or a manager gives a
 * technician of their company, a new generated temporary password (ADM-4,
 * MGR-13, AD-11). The order matters: the Auth trigger
 * clears must_change_password when the password changes, so the flag is set
 * again afterwards (DB.md section 9).
 */
import { withSupabase } from "npm:@supabase/server@1";
import {
  authErrorCode,
  databaseErrorCode,
  errorResponse,
  handle,
  json,
  readJson,
} from "../_shared/http.ts";
import { userIdBody } from "../_shared/schemas.ts";
import { generateTempPassword } from "../_shared/temp-password.ts";

export default {
  fetch: withSupabase({ auth: "user" }, (req, ctx) =>
    handle("reset-password", async () => {
      if (req.method !== "POST") return errorResponse("method_not_allowed");

      const parsed = userIdBody.safeParse(await readJson(req));
      if (!parsed.success) return errorResponse("invalid_input");
      const targetId = parsed.data.user_id;

      const actorId = ctx.userClaims!.id;
      const admin = ctx.supabaseAdmin;

      const { error: checkError } = await admin.rpc("account_assert_manageable", {
        p_actor_id: actorId,
        p_target_id: targetId,
      });
      if (checkError) return errorResponse(databaseErrorCode(checkError));

      const password = generateTempPassword();
      const { error: updateError } = await admin.auth.admin.updateUserById(targetId, { password });
      if (updateError) {
        const code = authErrorCode(updateError);
        if (code === "unexpected") console.error("updateUserById failed:", updateError.message);
        return errorResponse(code);
      }

      const { error: markError } = await admin.rpc("account_mark_password_temporary", {
        p_actor_id: actorId,
        p_target_id: targetId,
      });
      if (markError) {
        const code = databaseErrorCode(markError);
        if (code === "unexpected") console.error("account_mark_password_temporary failed:", markError.message);
        return errorResponse(code);
      }

      const { data: profile } = await admin
        .from("profiles")
        .select("full_name, email")
        .eq("id", targetId)
        .single();

      // The password leaves this function once, in this response.
      return json({
        user_id: targetId,
        full_name: profile?.full_name ?? null,
        email: profile?.email ?? null,
        password,
      });
    }),
  ),
};
