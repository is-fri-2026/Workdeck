"use server";

import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { errorMessage, rpcErrorCode } from "@/lib/errors";
import type { OrderStatus } from "@/lib/labels";
import { orderEditPlan, orderPermissions } from "@/lib/orders";
import { finishOnBehalfSchema, type FinishOnBehalfInput } from "@/lib/schemas/finish-on-behalf";
import {
  editOrderSchema,
  orderFormSchema,
  toChecklistPayload,
  toCreateOrderArgs,
  toUpdateOrderArgs,
  type OrderFormInput,
} from "@/lib/schemas/work-order";
import { createClient } from "@/lib/supabase/server";
import { zonedDateTimeToIso } from "@/lib/time";
import { revalidateOrders } from "./revalidate";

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

  revalidateOrders();
  return {
    ok: true,
    data: { id, code: order?.order_code ?? "", technicianCount: parsed.data.technician_ids.length },
  };
}

export type UpdatedOrder = { code: string };

/**
 * Saves an edit (MGR-8). Only the parts that changed are sent, in this order:
 * details, technicians, checklist. The current order is read again here, so the
 * client cannot decide what changed.
 */
export async function updateWorkOrder(orderId: string, values: OrderFormInput): Promise<ActionResult<UpdatedOrder>> {
  await requireRole("manager");

  const id = z.guid().safeParse(orderId);
  const parsed = editOrderSchema.safeParse(values);
  if (!id.success || !parsed.success) return { ok: false, error: INVALID_FORM };

  const supabase = await createClient();
  const [orderResult, techniciansResult, checklistResult] = await Promise.all([
    supabase
      .from("work_orders")
      .select(
        "order_code, status, job_title, client_name, client_address, contact_number, description, priority, category, scheduled_start, estimated_minutes",
      )
      .eq("id", id.data)
      .maybeSingle(),
    supabase.from("order_technicians").select("technician_id").eq("work_order_id", id.data),
    supabase
      .from("order_checklist_items")
      .select("id, label")
      .eq("work_order_id", id.data)
      .order("position")
      .order("created_at"),
  ]);

  const order = orderResult.data;
  if (!order) return { ok: false, error: errorMessage("order_not_found") };

  const permissions = orderPermissions(order.status);
  if (!permissions.canEdit) return { ok: false, error: errorMessage("invalid_order_state") };

  const plan = orderEditPlan(
    {
      ...order,
      technician_ids: (techniciansResult.data ?? []).map((row) => row.technician_id),
      checklist: checklistResult.data ?? [],
    },
    parsed.data,
  );
  // The technicians are locked once work has started (A-7).
  if (plan.technicians && !permissions.canEditTechnicians) {
    return { ok: false, error: errorMessage("invalid_order_state") };
  }

  const steps: { name: string; run: () => PromiseLike<{ error: { code?: string; message?: string } | null }> }[] = [];
  if (plan.details) {
    steps.push({
      name: "the details",
      run: () => supabase.rpc("update_work_order", toUpdateOrderArgs(id.data, parsed.data)),
    });
  }
  if (plan.technicians) {
    steps.push({
      name: "the technicians",
      run: () =>
        supabase.rpc("set_order_technicians", {
          p_order_id: id.data,
          p_technician_ids: parsed.data.technician_ids,
        }),
    });
  }
  if (plan.checklist) {
    steps.push({
      name: "the checklist",
      run: () =>
        supabase.rpc("set_checklist_items", {
          p_order_id: id.data,
          p_items: toChecklistPayload(parsed.data),
        }),
    });
  }

  for (const [index, step] of steps.entries()) {
    const { error } = await step.run();
    if (!error) continue;

    // Earlier steps are already saved, so say what was and what was not.
    const saved = steps.slice(0, index).map((done) => done.name);
    const notSaved = steps.slice(index).map((todo) => todo.name);
    revalidateOrders();
    const detail =
      saved.length > 0 ? ` Saved: ${saved.join(", ")}. Not saved: ${notSaved.join(", ")}.` : "";
    return { ok: false, error: `${errorMessage(rpcErrorCode(error))}${detail}` };
  }

  revalidateOrders();
  return { ok: true, data: { code: order.order_code ?? "" } };
}

/** Cancels an order that has not started (MGR-9, AC-10). The technicians are notified. */
export async function cancelWorkOrder(orderId: string): Promise<ActionResult<null>> {
  await requireRole("manager");

  const id = z.guid().safeParse(orderId);
  if (!id.success) return { ok: false, error: INVALID_FORM };

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_work_order", { p_order_id: id.data });
  if (error) return { ok: false, error: errorMessage(rpcErrorCode(error)) };

  revalidateOrders();
  return { ok: true, data: null };
}

const declineDecisionInput = z.object({ requestId: z.guid(), approve: z.boolean() });

/**
 * Approves or rejects a technician's decline request (MGR-10, AC-5). Approval
 * removes the technician, rejection makes them Accepted. The technician is notified.
 */
export async function decideDeclineRequest(requestId: string, approve: boolean): Promise<ActionResult<null>> {
  await requireRole("manager");

  const parsed = declineDecisionInput.safeParse({ requestId, approve });
  if (!parsed.success) return { ok: false, error: INVALID_FORM };

  const supabase = await createClient();
  const { error } = await supabase.rpc("decide_decline_request", {
    p_request_id: parsed.data.requestId,
    p_approve: parsed.data.approve,
  });
  if (error) return { ok: false, error: errorMessage(rpcErrorCode(error)) };

  revalidateOrders();
  return { ok: true, data: null };
}

const finishOnBehalfIds = z.object({ orderId: z.guid(), technicianId: z.guid() });

/**
 * Finishes work for an assigned technician who did not press Finish (MGR-11,
 * AC-9, A-83). The entered times count in statistics and are recorded as
 * entered by the manager. Nobody is notified (PRD 9).
 */
export async function finishWorkOnBehalf(
  input: { orderId: string; technicianId: string } & FinishOnBehalfInput,
): Promise<ActionResult<OrderStatus>> {
  await requireRole("manager");

  const ids = finishOnBehalfIds.safeParse(input);
  const parsed = finishOnBehalfSchema().safeParse(input);
  if (!ids.success || !parsed.success) return { ok: false, error: INVALID_FORM };

  const { startDate, startTime, finishDate, finishTime, noSignatureReason } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("finish_work_on_behalf", {
    p_order_id: ids.data.orderId,
    p_technician_id: ids.data.technicianId,
    p_finished_at: zonedDateTimeToIso(finishDate, finishTime),
    p_started_at: startDate && startTime ? zonedDateTimeToIso(startDate, startTime) : undefined,
    p_no_signature_reason: noSignatureReason || undefined,
  });
  if (error || !data) return { ok: false, error: errorMessage(error ? rpcErrorCode(error) : undefined) };

  revalidateOrders();
  return { ok: true, data };
}

const conflictInput = z.object({
  technicianIds: z.array(z.guid()).max(100),
  date: z.string(),
  time: z.string(),
  minutes: z.number().int().min(15).max(480),
  excludeOrderId: z.guid().optional(),
});

/** Overlaps with accepted, open orders of the chosen technicians. A warning only (MGR-7, AC-12). */
export async function checkScheduleConflicts(input: {
  technicianIds: string[];
  date: string;
  time: string;
  minutes: number;
  /** The order being edited, which never conflicts with itself. */
  excludeOrderId?: string;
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
    p_exclude_order_id: parsed.data.excludeOrderId,
  });
  if (error) return { ok: false, error: errorMessage(rpcErrorCode(error)) };
  return { ok: true, data: data ?? [] };
}
