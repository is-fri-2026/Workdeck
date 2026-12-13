import type { OrderCategory, OrderPriority, OrderStatus, WorkState } from "@/lib/labels";
import type { OrderFormValues } from "@/lib/schemas/work-order";
import { formatTime, todayString, zonedDateTimeToIso } from "./time";

/*
 * What a manager may do with an order, and which parts of an edit changed.
 * Rules from PRD 6.3 and A-7. The database enforces the same ones.
 */

const BEFORE_WORK = new Set<OrderStatus>(["new", "waiting", "scheduled"]);

export function orderPermissions(status: OrderStatus): {
  canEdit: boolean;
  canEditTechnicians: boolean;
  canCancel: boolean;
  canDecideDecline: boolean;
} {
  return {
    canEdit: status !== "completed" && status !== "cancelled",
    canEditTechnicians: BEFORE_WORK.has(status),
    canCancel: BEFORE_WORK.has(status),
    // A decline request is decided while the order is waiting or scheduled (MGR-10, A-81).
    canDecideDecline: status === "waiting" || status === "scheduled",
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

const OPEN_FOR_FINISH = new Set<OrderStatus>(["waiting", "scheduled", "in_progress"]);

/**
 * A manager may finish work for a technician who has not finished, on an open
 * order, once the appointment start has passed (MGR-11, AC-9, A-13, A-83).
 */
export function canFinishOnBehalf(
  { status, scheduledStart, workState }: { status: OrderStatus; scheduledStart: string; workState: WorkState },
  now: Date,
): boolean {
  return (
    OPEN_FOR_FINISH.has(status) && now.getTime() >= new Date(scheduledStart).getTime() && workState !== "finished"
  );
}

export type DateTimeFields = { date: string; time: string };

const MINUTE_MS = 60_000;

/**
 * The prefilled times of the Finish work dialog (A-83): the planned slot, never
 * later than now. The start is asked only when the technician never started.
 */
export function finishTimeDefaults(
  { scheduledStart, scheduledEnd, startedAt }: { scheduledStart: string; scheduledEnd: string; startedAt: string | null },
  now: Date,
): { start: DateTimeFields | null; finish: DateTimeFields } {
  const start = new Date(startedAt ?? scheduledStart).getTime();
  const latest = Math.min(now.getTime(), new Date(scheduledEnd).getTime());
  // The fields hold whole minutes, and a measured start has seconds: the
  // earliest finish is the first whole minute at or after the start, because
  // the database rejects a finish before the start. Ljubljana offsets are whole
  // hours, so the UTC minute is the local minute.
  const earliest = Math.ceil(start / MINUTE_MS) * MINUTE_MS;
  const finish = new Date(Math.min(now.getTime(), Math.max(earliest, Math.floor(latest / MINUTE_MS) * MINUTE_MS)));

  return {
    start: startedAt ? null : { date: todayString(new Date(scheduledStart)), time: formatTime(scheduledStart) },
    finish: { date: todayString(finish), time: formatTime(finish) },
  };
}
