/**
 * deactivate-account: the administrator deactivates a manager (ADM-4, AD-12),
 * or a manager deactivates a technician of their company (AC-17). A technician
 * with open orders fails with open_orders_exist.
 * account_deactivate blocks data access at once and is idempotent, so a
 * failed ban can be retried by calling this function again.
 */
import { withSupabase } from "npm:@supabase/server@1";
import { databaseErrorCode, errorResponse, handle, json, readJson } from "../_shared/http.ts";
import { userIdBody } from "../_shared/schemas.ts";

// About 100 years: Auth has no permanent ban, and accounts are never reactivated.
const BAN_DURATION = "876000h";

export default {
  fetch: withSupabase({ auth: "user" }, (req, ctx) =>
    handle("deactivate-account", async () => {
      if (req.method !== "POST") return errorResponse("method_not_allowed");

      const parsed = userIdBody.safeParse(await readJson(req));
      if (!parsed.success) return errorResponse("invalid_input");
      const targetId = parsed.data.user_id;

      const actorId = ctx.userClaims!.id;
      const admin = ctx.supabaseAdmin;

      const { error: deactivateError } = await admin.rpc("account_deactivate", {
        p_actor_id: actorId,
        p_target_id: targetId,
      });
      if (deactivateError) return errorResponse(databaseErrorCode(deactivateError));

      const { error: banError } = await admin.auth.admin.updateUserById(targetId, {
        ban_duration: BAN_DURATION,
      });
      if (banError) {
        console.error("Ban failed after deactivation:", banError.message);
        return errorResponse("ban_failed");
      }

      return json({ user_id: targetId });
    }),
  ),
};
