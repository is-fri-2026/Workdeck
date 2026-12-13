import type {
  ConfirmationState,
  OrderCategory,
  OrderPriority,
  OrderStatus,
  WorkState,
} from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";

/*
 * Everything the order details panel shows (MGR-6, read only). Every read goes
 * through RLS, so an order of another company is simply not found. Photos and
 * the signature are private files, shown through short-lived signed URLs.
 */

const SIGNED_URL_SECONDS = 10 * 60;

export type OrderTechnicianDetail = {
  id: string;
  name: string;
  confirmation: ConfirmationState;
  workState: WorkState;
  startedAt: string | null;
  finishedAt: string | null;
  workSeconds: number | null;
  /** The start or the finish was entered by a manager (PRD 8). */
  enteredByManager: boolean;
  comment: string | null;
  /** The open decline request, which the manager approves or rejects (MGR-10). */
  declineRequest: { id: string; reason: string } | null;
};

export type OrderDetails = {
  id: string;
  code: string;
  jobTitle: string;
  status: OrderStatus;
  priority: OrderPriority;
  category: OrderCategory;
  clientName: string;
  clientAddress: string;
  contactNumber: string;
  description: string | null;
  scheduledStart: string;
  scheduledEnd: string;
  estimatedMinutes: number | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  durationSeconds: number | null;
  technicians: OrderTechnicianDetail[];
  checklist: { id: string; label: string; done: boolean }[];
  photos: { id: string; slot: number; url: string | null }[];
  signature: {
    signerName: string | null;
    noSignatureReason: string | null;
    url: string | null;
  } | null;
};

/** The order, or null when it does not exist or belongs to another company. */
export async function loadOrderDetails(orderId: string): Promise<OrderDetails | null> {
  const supabase = await createClient();

  const { data: order } = await supabase
    .from("work_orders")
    .select(
      "id, order_code, job_title, status, priority, category, client_name, client_address, contact_number, description, scheduled_start, scheduled_end, estimated_minutes, created_at, started_at, finished_at, duration_seconds",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return null;

  const [techniciansResult, checklistResult, photosResult, signatureResult, declineResult] = await Promise.all([
    supabase
      .from("order_technicians")
      .select(
        "technician_id, confirmation, work_state, started_at, finished_at, started_by, finished_by, work_seconds, comment, assigned_at",
      )
      .eq("work_order_id", orderId)
      .order("assigned_at"),
    supabase
      .from("order_checklist_items")
      .select("id, label, done_at")
      .eq("work_order_id", orderId)
      .order("position")
      .order("created_at"),
    supabase.from("order_photos").select("id, slot, storage_path").eq("work_order_id", orderId).order("slot"),
    supabase
      .from("order_signatures")
      .select("signer_name, no_signature_reason, storage_path")
      .eq("work_order_id", orderId)
      .maybeSingle(),
    supabase
      .from("order_decline_requests")
      .select("id, technician_id, reason")
      .eq("work_order_id", orderId)
      .eq("status", "pending"),
  ]);

  const assigned = techniciansResult.data ?? [];
  const profileIds = [
    ...new Set(assigned.flatMap((row) => [row.technician_id, row.started_by, row.finished_by]).filter(Boolean)),
  ] as string[];
  const { data: profiles } = profileIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", profileIds)
    : { data: [] };
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
  const declines = new Map(
    (declineResult.data ?? []).map((row) => [row.technician_id, { id: row.id, reason: row.reason }]),
  );

  const photoRows = photosResult.data ?? [];
  const signature = signatureResult.data;
  const [photoUrls, signatureUrl] = await Promise.all([
    photoRows.length
      ? supabase.storage.from("order-photos").createSignedUrls(
          photoRows.map((row) => row.storage_path),
          SIGNED_URL_SECONDS,
        )
      : Promise.resolve({ data: [] }),
    signature?.storage_path
      ? supabase.storage.from("order-signatures").createSignedUrl(signature.storage_path, SIGNED_URL_SECONDS)
      : Promise.resolve({ data: null }),
  ]);
  const urlByPath = new Map((photoUrls.data ?? []).map((row) => [row.path, row.signedUrl]));

  return {
    id: order.id,
    code: order.order_code ?? "",
    jobTitle: order.job_title,
    status: order.status,
    priority: order.priority,
    category: order.category,
    clientName: order.client_name,
    clientAddress: order.client_address,
    contactNumber: order.contact_number,
    description: order.description,
    scheduledStart: order.scheduled_start,
    scheduledEnd: order.scheduled_end,
    estimatedMinutes: order.estimated_minutes,
    createdAt: order.created_at,
    startedAt: order.started_at,
    finishedAt: order.finished_at,
    durationSeconds: order.duration_seconds,
    technicians: assigned.map((row) => ({
      id: row.technician_id,
      name: names.get(row.technician_id) ?? "Unknown technician",
      confirmation: row.confirmation,
      workState: row.work_state,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      workSeconds: row.work_seconds,
      enteredByManager:
        (row.started_by !== null && row.started_by !== row.technician_id) ||
        (row.finished_by !== null && row.finished_by !== row.technician_id),
      comment: row.comment,
      declineRequest: declines.get(row.technician_id) ?? null,
    })),
    checklist: (checklistResult.data ?? []).map((row) => ({ id: row.id, label: row.label, done: row.done_at !== null })),
    photos: photoRows.map((row) => ({ id: row.id, slot: row.slot, url: urlByPath.get(row.storage_path) ?? null })),
    signature: signature
      ? {
          signerName: signature.signer_name,
          noSignatureReason: signature.no_signature_reason,
          url: signatureUrl.data?.signedUrl ?? null,
        }
      : null,
  };
}
