/**
 * create-account: the administrator adds a manager to an existing company
 * (ADM-3). The manager task extends it to technicians.
 */
import { withSupabase } from "npm:@supabase/server@1";
import { cleanupDetails, deleteUsers } from "../_shared/accounts.ts";
import {
  authErrorCode,
  databaseErrorCode,
  errorResponse,
  handle,
  json,
  readJson,
} from "../_shared/http.ts";
import { createAccountBody } from "../_shared/schemas.ts";
import { generateTempPassword } from "../_shared/temp-password.ts";

export default {
  fetch: withSupabase({ auth: "user" }, (req, ctx) =>
    handle("create-account", async () => {
      if (req.method !== "POST") return errorResponse("method_not_allowed");

      const parsed = createAccountBody.safeParse(await readJson(req));
      if (!parsed.success) return errorResponse("invalid_input");
      const input = parsed.data;

      const actorId = ctx.userClaims!.id;
      const admin = ctx.supabaseAdmin;

      // 1. Rights, the company, and the manager limit, before any Auth user exists.
      const { error: checkError } = await admin.rpc("account_assert_can_create", {
        p_actor_id: actorId,
        p_role: "manager",
        p_company_id: input.company_id,
        p_count: 1,
      });
      if (checkError) return errorResponse(databaseErrorCode(checkError));

      // 2. The Auth user, with a generated password.
      const password = generateTempPassword();
      const { data, error } = await admin.auth.admin.createUser({
        email: input.email,
        password,
        email_confirm: true,
      });
      if (error || !data.user) {
        const code = authErrorCode(error);
        if (code === "unexpected") console.error("createUser failed:", error?.message);
        return errorResponse(code, code === "email_exists" ? { email: input.email } : {});
      }
      const userId = data.user.id;

      // 3. The profile and the log entry. The limit is checked again under a lock.
      const { error: profileError } = await admin.rpc("account_create_profile", {
        p_actor_id: actorId,
        p_user_id: userId,
        p_role: "manager",
        p_company_id: input.company_id,
        p_full_name: input.full_name,
        p_email: input.email,
        p_phone: input.phone,
      });
      if (profileError) {
        const leftover = await deleteUsers(admin, [userId]);
        const code = databaseErrorCode(profileError);
        if (code === "unexpected") console.error("account_create_profile failed:", profileError.message);
        return errorResponse(code, cleanupDetails(leftover));
      }

      // The password leaves this function once, in this response.
      return json({
        user_id: userId,
        full_name: input.full_name,
        email: input.email,
        password,
      });
    }),
  ),
};
