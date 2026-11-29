import type { OrderCategory, OrderPriority, OrderStatus } from "@/lib/labels";
import type { OrderFormValues } from "@/lib/schemas/work-order";
import { zonedDateTimeToIso } from "./time";

/*
 * What a manager may do with an order, and which parts of an edit changed.
 * Rules from PRD 6.3 and A-7. The database enforces the same ones.
 */

const BEFORE_WORK = new Set<OrderStatus>(["new", "waiting", "scheduled"]);

export function orderPermissions(status: OrderStatus): {
  canEdit: boolean;
  canEditTechnicians: boolean;
  canCancel: boolean;
} {
  return {
    canEdit: status !== "completed" && status !== "cancelled",
    canEditTechnicians: BEFORE_WORK.has(status),
    canCancel: BEFORE_WORK.has(status),
  };
}

export type CurrentOrder = {
  job_title: string;
  client_name: string;
  client_address: string;
  contact_number: string;
  description: string | null;
  priority: OrderPriority;
  category: OrderCategory;
  scheduled_start: string;
  estimated_minutes: number | null;
  technician_ids: string[];
  checklist: { id: string; label: string }[];
};

export type EditPlan = { details: boolean; technicians: boolean; checklist: boolean };

/** Which of the three database calls an edit needs. Unchanged parts are skipped. */
export function orderEditPlan(current: CurrentOrder, next: OrderFormValues): EditPlan {
  const details =
    current.job_title !== next.job_title.trim() ||
    current.client_name !== next.client_name.trim() ||
    current.client_address !== next.client_address.trim() ||
    current.contact_number !== next.contact_number.trim() ||
    (current.description ?? "") !== next.description.trim() ||
    current.priority !== next.priority ||
    current.category !== next.category ||
    new Date(current.scheduled_start).getTime() !== new Date(zonedDateTimeToIso(next.date, next.time)).getTime() ||
    current.estimated_minutes !== next.minutes;

  const before = new Set(current.technician_ids);
  const after = new Set(next.technician_ids);
  const technicians = before.size !== after.size || [...after].some((id) => !before.has(id));

  const wanted = next.checklist.map((item) => ({ id: item.id, label: item.label.trim() })).filter((item) => item.label);
  const checklist =
    wanted.length !== current.checklist.length ||
    wanted.some((item, index) => item.id !== current.checklist[index].id || item.label !== current.checklist[index].label);

  return { details, technicians, checklist };
}
