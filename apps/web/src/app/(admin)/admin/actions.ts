"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { errorMessage, rpcErrorCode } from "@/lib/errors";
import { invokeFunction } from "@/lib/functions";
import {
  companySchema,
  createCompanySchema,
  toCompanyPayload,
  toCreateCompanyPayload,
  type CompanyValues,
  type CreateCompanyValues,
} from "@/lib/schemas/company";
import { addManagerSchema, toManagerPayload, type AddManagerValues } from "@/lib/schemas/manager";
import { createClient } from "@/lib/supabase/server";

/*
 * Administrator writes (Tech.md 7.3): check the role, validate with Zod, call
 * the database or Edge Function, map the error code, then revalidate. Actions
 * that create credentials return them to the client once and never log them.
 */

export type Credential = { full_name: string; email: string; password: string };

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

const INVALID_FORM = "Some details are not valid. Check the form and try again.";

const uuidSchema = z.guid();

// ADM-5: the database compares the typed name and raises name_mismatch.
const confirmNameSchema = z.string().trim().min(1).max(200);

/** Every admin page shows companies, managers, or the log, so all of them refresh. */
function refreshAdminPages() {
  revalidatePath("/admin", "layout");
}

export async function createCompany(
  values: CreateCompanyValues,
): Promise<ActionResult<{ companyId: string; companyCode: string | null; credentials: Credential[] }>> {
  await requireRole("system_admin");

  const parsed = createCompanySchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: INVALID_FORM };
  const payload = toCreateCompanyPayload(parsed.data);

  const supabase = await createClient();
  const { data, error } = await invokeFunction<{
    company_id: string;
    company_code: string | null;
    credentials: Credential[];
  }>(supabase, "create-company", payload);

  if (error) {
    // AD-7: name the email, and mark the manager field that holds it.
    const index =
      error.code === "email_exists" && error.email
        ? payload.managers.findIndex((manager) => manager.email === error.email)
        : -1;
    return {
      ok: false,
      error: errorMessage(error.code, error),
      field: index >= 0 ? `managers.${index}.email` : undefined,
    };
  }

  refreshAdminPages();
  return {
    ok: true,
    data: {
      companyId: data.company_id,
      companyCode: data.company_code,
      credentials: data.credentials.map(({ full_name, email, password }) => ({
        full_name,
        email,
        password,
      })),
    },
  };
}

export async function updateCompany(
  companyId: string,
  values: CompanyValues,
): Promise<ActionResult<{ changedFields: string[] }>> {
  await requireRole("system_admin");

  const id = uuidSchema.safeParse(companyId);
  const parsed = companySchema.safeParse(values);
  if (!id.success || !parsed.success) return { ok: false, error: INVALID_FORM };
  const payload = toCompanyPayload(parsed.data);

  const supabase = await createClient();
  // Optional fields left out of the call are saved as empty.
  const { data, error } = await supabase.rpc("update_company", {
    p_company_id: id.data,
    p_name: payload.name,
    p_industry: payload.industry,
    p_country_code: payload.country_code,
    p_city: payload.city,
    p_address: payload.address,
    p_phone: payload.phone,
    p_email: payload.email,
    p_working_days: payload.working_days ?? undefined,
    p_work_start: payload.work_start ?? undefined,
    p_work_end: payload.work_end ?? undefined,
  });
  if (error) return { ok: false, error: errorMessage(rpcErrorCode(error)) };

  refreshAdminPages();
  return { ok: true, data: { changedFields: data ?? [] } };
}

/**
 * Permanently deletes a company, its accounts, orders, photos, and signatures
 * (ADM-5, AC-18). On success the company page no longer exists, so the
 * administrator goes back to the dashboard.
 */
export async function deleteCompany(
  companyId: string,
  confirmName: string,
): Promise<ActionResult<null>> {
  await requireRole("system_admin");

  const id = uuidSchema.safeParse(companyId);
  const name = confirmNameSchema.safeParse(confirmName);
  if (!id.success) return { ok: false, error: errorMessage("invalid_input") };
  if (!name.success) return { ok: false, error: errorMessage("name_mismatch") };

  const supabase = await createClient();
  const { error } = await invokeFunction<{ company_id: string; leftover_user_ids?: string[] }>(
    supabase,
    "delete-company",
    { company_id: id.data, confirm_name: name.data },
  );
  if (error) return { ok: false, error: errorMessage(error.code) };

  refreshAdminPages();
  redirect("/admin");
}

export async function addManager(values: AddManagerValues): Promise<ActionResult<Credential>> {
  await requireRole("system_admin");

  const parsed = addManagerSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: INVALID_FORM };
  const manager = toManagerPayload(parsed.data);

  const supabase = await createClient();
  const { data, error } = await invokeFunction<Credential>(supabase, "create-account", {
    company_id: parsed.data.company_id,
    ...manager,
  });
  if (error) {
    return {
      ok: false,
      error: errorMessage(error.code, error),
      field: error.code === "email_exists" ? "email" : undefined,
    };
  }

  refreshAdminPages();
  return {
    ok: true,
    data: { full_name: data.full_name, email: data.email, password: data.password },
  };
}

export async function resetManagerPassword(userId: string): Promise<ActionResult<Credential>> {
  await requireRole("system_admin");

  const id = uuidSchema.safeParse(userId);
  if (!id.success) return { ok: false, error: errorMessage("invalid_input") };

  const supabase = await createClient();
  const { data, error } = await invokeFunction<{
    full_name: string | null;
    email: string | null;
    password: string;
  }>(supabase, "reset-password", { user_id: id.data });
  if (error) return { ok: false, error: errorMessage(error.code) };

  refreshAdminPages();
  return {
    ok: true,
    data: { full_name: data.full_name ?? "", email: data.email ?? "", password: data.password },
  };
}

export async function deactivateManager(userId: string): Promise<ActionResult<null>> {
  await requireRole("system_admin");

  const id = uuidSchema.safeParse(userId);
  if (!id.success) return { ok: false, error: errorMessage("invalid_input") };

  const supabase = await createClient();
  const { error } = await invokeFunction<{ user_id: string }>(supabase, "deactivate-account", {
    user_id: id.data,
  });
  // A failed ban still deactivated the account, so the pages refresh either way.
  refreshAdminPages();
  if (error) return { ok: false, error: errorMessage(error.code) };

  return { ok: true, data: null };
}
