"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { errorMessage, rpcErrorCode } from "@/lib/errors";
import { orderFormSchema, toCreateOrderArgs, type OrderFormInput } from "@/lib/schemas/work-order";
import { createClient } from "@/lib/supabase/server";
import { zonedDateTimeToIso } from "@/lib/time";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type CreatedOrder = { id: string; code: string; technicianCount: number };

export type ScheduleConflict = {
  technician_id: string;
  work_order_id: string;
  order_code: string;
  job_title: string;
  scheduled_start: string;
  scheduled_end: string;
};

const INVALID_FORM = errorMessage("invalid_input");

export async function createWorkOrder(values: OrderFormInput): Promise<ActionResult<CreatedOrder>> {
  await requireRole("manager");

  const parsed = orderFormSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: INVALID_FORM };

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_work_order", toCreateOrderArgs(parsed.data));
  if (error || !id) return { ok: false, error: errorMessage(error ? rpcErrorCode(error) : undefined) };

  const { data: order } = await supabase.from("work_orders").select("order_code").eq("id", id).maybeSingle();

  revalidatePath("/team/[id]", "page");
  revalidatePath("/team/[id]/orders", "page");
  revalidatePath("/orders");
  return {
    ok: true,
    data: { id, code: order?.order_code ?? "", technicianCount: parsed.data.technician_ids.length },
  };
}

const conflictInput = z.object({
  technicianIds: z.array(z.uuid()).max(100),
  date: z.string(),
  time: z.string(),
  minutes: z.number().int().min(15).max(480),
});

/** Overlaps with accepted, open orders of the chosen technicians. A warning only (MGR-7, AC-12). */
export async function checkScheduleConflicts(input: {
  technicianIds: string[];
  date: string;
  time: string;
  minutes: number;
}): Promise<ActionResult<ScheduleConflict[]>> {
  await requireRole("manager");

  const parsed = conflictInput.safeParse(input);
  if (!parsed.success || parsed.data.technicianIds.length === 0) return { ok: true, data: [] };

  let start: string;
  try {
    start = zonedDateTimeToIso(parsed.data.date, parsed.data.time);
  } catch {
    return { ok: true, data: [] };
  }
  const end = new Date(new Date(start).getTime() + parsed.data.minutes * 60_000).toISOString();

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_schedule_conflicts", {
    p_technician_ids: parsed.data.technicianIds,
    p_start: start,
    p_end: end,
  });
  if (error) return { ok: false, error: errorMessage(rpcErrorCode(error)) };
  return { ok: true, data: data ?? [] };
}
