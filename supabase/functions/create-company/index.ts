/**
 * create-company: the administrator creates a company with 0 to 3 managers
 * in one Save (task 002, AD-5 to AD-7). All or nothing (P-3): if any step
 * fails, the Auth users created so far are removed and no company remains.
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
import { createCompanyBody } from "../_shared/schemas.ts";
import { generateTempPassword } from "../_shared/temp-password.ts";

type CreatedManager = {
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  password: string;
};

export default {
  fetch: withSupabase({ auth: "user" }, (req, ctx) =>
    handle("create-company", async () => {
      if (req.method !== "POST") return errorResponse("method_not_allowed");

      const parsed = createCompanyBody.safeParse(await readJson(req));
      if (!parsed.success) return errorResponse("invalid_input");
      const input = parsed.data;

      const actorId = ctx.userClaims!.id;
      const admin = ctx.supabaseAdmin;

      // 1. Rights and the manager limit, before any Auth user exists.
      const { error: checkError } = await admin.rpc("account_assert_can_create", {
        p_actor_id: actorId,
        p_role: "manager",
        p_company_id: null,
        p_count: input.managers.length,
      });
      if (checkError) return errorResponse(databaseErrorCode(checkError));

      // 2. One Auth user per manager, each with a generated password.
      const created: CreatedManager[] = [];
      for (const manager of input.managers) {
        const password = generateTempPassword();
        const { data, error } = await admin.auth.admin.createUser({
          email: manager.email,
          password,
          email_confirm: true,
        });
        if (error || !data.user) {
          const leftover = await deleteUsers(admin, created.map((m) => m.user_id));
          const code = authErrorCode(error);
          if (code === "unexpected") console.error("createUser failed:", error?.message);
          return errorResponse(code, {
            ...(code === "email_exists" ? { email: manager.email } : {}),
            ...cleanupDetails(leftover),
          });
        }
        created.push({ user_id: data.user.id, ...manager, password });
      }

      // 3. The company, the profiles, and the log entries in one transaction.
      const { data: companyId, error: createError } = await admin.rpc("company_create", {
        p_actor_id: actorId,
        p_name: input.name,
        p_industry: input.industry,
        p_country_code: input.country_code,
        p_city: input.city,
        p_address: input.address,
        p_phone: input.phone,
        p_email: input.email,
        p_working_days: input.working_days,
        p_work_start: input.work_start,
        p_work_end: input.work_end,
        p_managers: created.map(({ user_id, full_name, email, phone }) => ({
          user_id,
          full_name,
          email,
          phone,
        })),
      });
      if (createError || typeof companyId !== "string") {
        const leftover = await deleteUsers(admin, created.map((m) => m.user_id));
        const code = createError ? databaseErrorCode(createError) : "unexpected";
        if (code === "unexpected") console.error("company_create failed:", createError?.message);
        return errorResponse(code, cleanupDetails(leftover));
      }

      const { data: company } = await admin
        .from("companies")
        .select("company_code")
        .eq("id", companyId)
        .single();

      // The passwords leave this function once, in this response.
      return json({
        company_id: companyId,
        company_code: company?.company_code ?? null,
        credentials: created.map(({ user_id, full_name, email, password }) => ({
          user_id,
          full_name,
          email,
          password,
        })),
      });
    }),
  ),
};
