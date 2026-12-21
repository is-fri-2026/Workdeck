"use server";

import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { MAX_ORDER_MINUTES, MIN_ORDER_MINUTES } from "@/lib/calendar";
import { errorMessage, rpcErrorCode } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "../orders/actions";
import { revalidateOrders } from "../orders/revalidate";

const scheduleInput = z.object({
  orderId: z.guid(),
  start: z.iso.datetime({ offset: true }),
  minutes: z.number().int().min(MIN_ORDER_MINUTES).max(MAX_ORDER_MINUTES),
  technicianIds: z.array(z.guid()).max(50),
});

/**
 * Saves a change made on the calendar: a drop from the unassigned list, a move,
 * a new technician, a resize, or an unassign (MGR-16, A-58 to A-61). One call to
 * `schedule_work_order`, which checks the status and sends the notifications.
 */
export async function scheduleOrder(
  orderId: string,
  start: string,
  minutes: number,
  technicianIds: string[],
): Promise<ActionResult<void>> {
  await requireRole("manager");

  const parsed = scheduleInput.safeParse({ orderId, start, minutes, technicianIds });
  if (!parsed.success) return { ok: false, error: errorMessage("invalid_input") };

  const supabase = await createClient();
  const { error } = await supabase.rpc("schedule_work_order", {
    p_order_id: parsed.data.orderId,
    p_scheduled_start: new Date(parsed.data.start).toISOString(),
    p_estimated_minutes: parsed.data.minutes,
    p_technician_ids: parsed.data.technicianIds,
  });
  if (error) return { ok: false, error: errorMessage(rpcErrorCode(error)) };

  revalidateOrders();
  return { ok: true, data: undefined };
}
