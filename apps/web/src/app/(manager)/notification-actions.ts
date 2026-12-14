"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { errorMessage, rpcErrorCode } from "@/lib/errors";
import { NOTIFICATION_LIMIT } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "./orders/actions";

const markReadInput = z.array(z.uuid()).max(NOTIFICATION_LIMIT).nullable();

/**
 * Marks the manager's own notifications as read, or all of them for `null`
 * (A-86, DB.md 8.4). The function only touches the caller's rows. The bell
 * lives in the layout, so the whole layout is revalidated.
 */
export async function markNotificationsRead(ids: string[] | null): Promise<ActionResult<void>> {
  await requireRole("manager");

  const parsed = markReadInput.safeParse(ids);
  if (!parsed.success) return { ok: false, error: errorMessage("invalid_input") };

  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_notifications_read", {
    p_notification_ids: parsed.data ?? undefined,
  });
  if (error) return { ok: false, error: errorMessage(rpcErrorCode(error)) };

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
