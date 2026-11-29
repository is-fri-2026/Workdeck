"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { invokeFunction } from "@/lib/functions";
import {
  addTechnicianSchema,
  toTechnicianPayload,
  type AddTechnicianValues,
} from "@/lib/schemas/technician";

export type Credential = { full_name: string; email: string; password: string };

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

const INVALID_FORM = "Some details are not valid. Check the form and try again.";

export async function addTechnician(
  values: AddTechnicianValues,
): Promise<ActionResult<Credential>> {
  const profile = await requireRole("manager");

  const parsed = addTechnicianSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: INVALID_FORM };
  const payload = toTechnicianPayload(parsed.data);

  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data, error } = await invokeFunction<Credential>(supabase, "create-account", {
    ...payload,
    company_id: profile.company_id,
  });
  if (error) {
    return {
      ok: false,
      error: errorMessage(error.code, error),
      field: error.code === "email_exists" ? "email" : undefined,
    };
  }

  revalidatePath("/team");
  return {
    ok: true,
    data: { full_name: data.full_name, email: data.email, password: data.password },
  };
}

const uuidSchema = z.uuid();

/** A new temporary password for a technician. Always allowed (MGR-13). */
export async function resetTechnicianPassword(technicianId: string): Promise<ActionResult<Credential>> {
  await requireRole("manager");

  const id = uuidSchema.safeParse(technicianId);
  if (!id.success) return { ok: false, error: errorMessage("invalid_input") };

  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { data, error } = await invokeFunction<{
    full_name: string | null;
    email: string | null;
    password: string;
  }>(supabase, "reset-password", { user_id: id.data });
  if (error) return { ok: false, error: errorMessage(error.code) };

  revalidatePath("/team/[id]", "page");
  return {
    ok: true,
    data: { full_name: data.full_name ?? "", email: data.email ?? "", password: data.password },
  };
}

/**
 * Deactivates a technician with no open orders (AC-17), then returns to the
 * team, because the profile of a deactivated technician is a 404.
 */
export async function deactivateTechnician(technicianId: string): Promise<ActionResult<null>> {
  await requireRole("manager");

  const id = uuidSchema.safeParse(technicianId);
  if (!id.success) return { ok: false, error: errorMessage("invalid_input") };

  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const { error } = await invokeFunction<{ user_id: string }>(supabase, "deactivate-account", {
    user_id: id.data,
  });
  // A failed ban still deactivated the account, so the team refreshes either way.
  if (error) {
    if (error.code === "ban_failed") revalidatePath("/team");
    return { ok: false, error: errorMessage(error.code) };
  }

  revalidatePath("/team");
  redirect("/team");
}
