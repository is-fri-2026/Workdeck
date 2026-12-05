import { tz, TZDate } from "@date-fns/tz";
import { addMonths, format } from "date-fns";
// Relative paths, not "@/", so Vitest can load this file without the app's path alias.
import { shiftDay, type BusyRow } from "./ai/schedule";
import {
  ORDER_PRIORITIES,
  pluralize,
  type ConfirmationState,
  type OrderCategory,
  type OrderPriority,
  type OrderStatus,
  type WorkState,
} from "./labels";
import {
  APP_TIME_ZONE,
  dayStartIso,
  formatDuration,
  formatFullDate,
  formatTime,
  formatWeekLabel,
  monthRange,
  nextDayStartIso,
  todayString,
  weekDays,
  weekRange,
  zonedDateTimeToIso,
} from "./time";

/*
 * The manager calendar (MGR-14 to MGR-16, A-57 to A-69): views, ranges, block
 * geometry and the effects of a drag-and-drop change. Pure functions over
 * instants, so the 23-hour and 25-hour days around a daylight saving change are
 * handled by real time, not by clock time. Days are "yyyy-MM-dd" in Ljubljana.
 */

const inAppZone = tz(APP_TIME_ZONE);
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

export const CALENDAR_VIEWS = ["day", "week", "month"] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export const CALENDAR_VIEW_LABELS: Record<CalendarView, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
};

/** Drops and resizes snap to 15 minutes, and a duration is 15 to 480 minutes (A-58, A-60). */
export const SNAP_MINUTES = 15;
export const MIN_ORDER_MINUTES = 15;
export const MAX_ORDER_MINUTES = 480;

/** Statuses whose blocks can still be moved, resized or unassigned (A-7, A-60). */
const CHANGEABLE = new Set<OrderStatus>(["new", "waiting", "scheduled"]);
/** Orders that make a technician busy, whatever their confirmation (A-49). */
const OPEN = new Set<OrderStatus>(["waiting", "scheduled", "in_progress"]);

export function isChangeable(status: OrderStatus): boolean {
  return CHANGEABLE.has(status);
}

/** The order fields that a calendar block and an unassigned card share. */
export type OrderSummary = {
  id: string;
  orderCode: string;
  jobTitle: string;
  clientName: string;
  clientAddress: string;
  category: OrderCategory;
  priority: OrderPriority;
  status: OrderStatus;
  /** ISO instants. */
  scheduledStart: string;
  scheduledEnd: string;
  estimatedMinutes: number;
};

/** One technician on one order (`get_calendar_entries`). */
export type CalendarEntry = OrderSummary & {
  technicianId: string;
  confirmation: ConfirmationState;
  workState: WorkState;
  /** The technician's own start and finish. */
  startedAt: string | null;
  finishedAt: string | null;
  enteredByManager: boolean;
};

export type CalendarBreak = {
  id: string;
  technicianId: string;
  workOrderId: string | null;
  startedAt: string;
  endedAt: string | null;
};

/** A half-open range of instants in milliseconds. */
export type Span = { start: number; end: number };

export type BlockExtent = {
  /** The appointment. */
  planned: Span;
  /** The technician's own work, once started (A-62). */
  actual: Span | null;
  /** Both together: what the block covers on the timeline. */
  outer: Span;
  /** Started and not finished, so the actual part grows with `now`. */
  live: boolean;
};

/**
 * The planned and actual extents of a block (A-62). Started work runs from the
 * technician's `started_at` to their `finished_at`, or to now until they finish.
 */
export function blockExtent(
  entry: Pick<CalendarEntry, "scheduledStart" | "scheduledEnd" | "startedAt" | "finishedAt">,
  now: number,
): BlockExtent {
  const planned = { start: Date.parse(entry.scheduledStart), end: Date.parse(entry.scheduledEnd) };
  if (!entry.startedAt) return { planned, actual: null, outer: planned, live: false };

  const start = Date.parse(entry.startedAt);
  const live = entry.finishedAt === null;
  const end = entry.finishedAt === null ? Math.max(start, now) : Date.parse(entry.finishedAt);
  return {
    planned,
    actual: { start, end },
    outer: { start: Math.min(planned.start, start), end: Math.max(planned.end, end) },
    live,
  };
}

/** A break at its actual time. An open break runs to now (MGR-15). */
export function breakSpan(entry: Pick<CalendarBreak, "startedAt" | "endedAt">, now: number): Span {
  const start = Date.parse(entry.startedAt);
  return { start, end: entry.endedAt === null ? Math.max(start, now) : Date.parse(entry.endedAt) };
}

/**
 * Lanes for the items of one row, so overlapping blocks sit one above the other.
 * Each item takes the first lane that is free at its start, and items that only
 * touch share a lane. Pass the drawn extents, including any minimum width.
 */
export function layoutLanes<T extends { key: string; start: number; end: number }>(
  items: readonly T[],
): { lanes: Map<string, number>; count: number } {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end || a.key.localeCompare(b.key));
  const laneEnds: number[] = [];
  const lanes = new Map<string, number>();
  for (const item of sorted) {
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    lanes.set(item.key, lane);
  }
  return { lanes, count: Math.max(1, laneEnds.length) };
}

/**
 * A horizontal offset in a Day row as a start instant (A-58). `scale` is pixels
 * per real hour and `dayStart` the ISO start of the Ljubljana day. The minutes
 * since midnight snap to 15 and stay within [0, maxMinutes]. Ljubljana offsets
 * are whole hours, so a 15-minute step from midnight is a 15-minute clock time,
 * also on the 23-hour and 25-hour days.
 */
export function pointerToSlot(px: number, scale: number, dayStart: string, maxMinutes = Infinity): string {
  const minutes = (px / scale) * 60;
  const snapped = Math.min(Math.max(0, Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES), maxMinutes);
  return new Date(Date.parse(dayStart) + snapped * MINUTE_MS).toISOString();
}

/** A Week drop: the target day at the order's Ljubljana clock time, across a DST change too (A-58). */
export function weekDropStart(orderStart: string, targetDay: string): string {
  return zonedDateTimeToIso(targetDay, formatTime(orderStart));
}

/** A resize by `deltaPx`, snapped to 15 minutes and kept within 15 to 480 minutes (A-60). */
export function resizedMinutes(minutes: number, deltaPx: number, scale: number): number {
  const raw = minutes + (deltaPx / scale) * 60;
  const snapped = Math.round(raw / SNAP_MINUTES) * SNAP_MINUTES;
  return Math.min(MAX_ORDER_MINUTES, Math.max(MIN_ORDER_MINUTES, snapped));
}

export type DayTimeline = {
  start: number;
  end: number;
  /** One mark per real hour, labelled with its Ljubljana clock time. */
  hours: { at: number; label: string }[];
};

/** A Ljubljana day as instants. A DST day has 23 or 25 hour marks. */
export function dayTimeline(day: string): DayTimeline {
  const start = Date.parse(dayStartIso(day) ?? "");
  const end = Date.parse(nextDayStartIso(day) ?? "");
  const hours: DayTimeline["hours"] = [];
  for (let at = start; at < end; at += HOUR_MS) hours.push({ at, label: formatTime(at) });
  return { start, end, hours };
}

export function parseCalendarView(raw: string): CalendarView {
  return (CALENDAR_VIEWS as readonly string[]).includes(raw) ? (raw as CalendarView) : "day";
}

/** A valid "yyyy-MM-dd", or today in Ljubljana. */
export function parseCalendarDate(raw: string, now: Date = new Date()): string {
  return dayStartIso(raw) ? raw : todayString(now);
}

/** The half-open range the server loads for a view, and its days. */
export function calendarRange(view: CalendarView, date: string): { from: string; to: string; days: string[] } {
  const anchor = new Date(dayStartIso(date) ?? Date.now());
  if (view === "day") {
    return { from: dayStartIso(date) ?? anchor.toISOString(), to: nextDayStartIso(date) ?? anchor.toISOString(), days: [date] };
  }
  if (view === "week") {
    const week = weekRange(anchor);
    return { from: week.from, to: week.to, days: weekDays(week.monday) };
  }
  const month = monthRange(anchor);
  const days: string[] = [];
  for (let day = todayString(new Date(month.from)); (dayStartIso(day) ?? month.to) < month.to; day = shiftDay(day, 1)) {
    days.push(day);
  }
  return { from: month.from, to: month.to, days };
}

/** The date one view step before (-1) or after (1). */
export function shiftCalendarDate(view: CalendarView, date: string, step: 1 | -1): string {
  if (view === "day") return shiftDay(date, step);
  if (view === "week") return shiftDay(date, 7 * step);
  const shifted = addMonths(new TZDate(new Date(dayStartIso(date) ?? Date.now()), APP_TIME_ZONE), step);
  return format(shifted, "yyyy-MM-dd", { in: inAppZone });
}

/** "Friday, 27 November 2026", "23 – 29 Nov 2026" or "November 2026". */
export function calendarLabel(view: CalendarView, date: string): string {
  const anchor = new Date(dayStartIso(date) ?? Date.now());
  if (view === "day") return formatFullDate(anchor);
  if (view === "week") return formatWeekLabel(weekRange(anchor).monday);
  return format(anchor, "MMMM yyyy", { in: inAppZone });
}

/** The Ljubljana day a block belongs to in Week and Month: its actual start once started (A-69). */
export function entryDay(entry: Pick<CalendarEntry, "scheduledStart" | "startedAt">): string {
  return todayString(new Date(entry.startedAt ?? entry.scheduledStart));
}

/** "5 h 30 min · 3 orders" (MGR-3, A-65). Plain values, never a percentage. */
export function formatWorkload(minutes: number, count: number): string {
  return count === 0 ? "No orders" : `${formatDuration(minutes * 60)} · ${pluralize(count, "order")}`;
}

/** A shade step for a Month cell from its scheduled minutes: 0 (none) to 4 (six hours or more). */
export function loadLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 120) return 1;
  if (minutes < 240) return 2;
  if (minutes < 360) return 3;
  return 4;
}

/** Busy rows for free or busy (A-49): open orders other than the one being scheduled. */
export function busyRows(entries: readonly CalendarEntry[], excludeOrderId: string): BusyRow[] {
  return entries
    .filter((entry) => entry.id !== excludeOrderId && OPEN.has(entry.status))
    .map((entry) => ({
      technician_id: entry.technicianId,
      order_code: entry.orderCode,
      job_title: entry.jobTitle,
      start: entry.scheduledStart,
      end: entry.scheduledEnd,
      confirmation: entry.confirmation,
    }));
}

/** The slot and the technicians of an order, before or after a change. */
export type Schedule = { start: string; minutes: number; technicianIds: string[] };

export type ChangeEffects = {
  added: string[];
  removed: string[];
  staying: string[];
  timeChanged: boolean;
  /** Who `schedule_work_order` notifies: the staying technicians when the slot changed, and the new ones. */
  notified: string[];
  unchanged: boolean;
};

/** What a change does, following `schedule_work_order` (docs/DB.md 8.2). */
export function changeEffects(previous: Schedule, next: Schedule): ChangeEffects {
  const before = new Set(previous.technicianIds);
  const after = [...new Set(next.technicianIds)];
  const added = after.filter((id) => !before.has(id));
  const removed = previous.technicianIds.filter((id) => !after.includes(id));
  const staying = previous.technicianIds.filter((id) => after.includes(id));
  const timeChanged =
    Date.parse(previous.start) !== Date.parse(next.start) || previous.minutes !== next.minutes;
  return {
    added,
    removed,
    staying,
    timeChanged,
    notified: [...(timeChanged ? staying : []), ...added],
    unchanged: !timeChanged && added.length === 0 && removed.length === 0,
  };
}

export type CalendarData = { entries: CalendarEntry[]; unassigned: OrderSummary[] };
export type ScheduleChange = Schedule & { orderId: string };

function summaryOf(order: OrderSummary): OrderSummary {
  return {
    id: order.id,
    orderCode: order.orderCode,
    jobTitle: order.jobTitle,
    clientName: order.clientName,
    clientAddress: order.clientAddress,
    category: order.category,
    priority: order.priority,
    status: order.status,
    scheduledStart: order.scheduledStart,
    scheduledEnd: order.scheduledEnd,
    estimatedMinutes: order.estimatedMinutes,
  };
}

/** Unassigned orders by priority, then appointment (A-64). */
export function compareUnassigned(a: OrderSummary, b: OrderSummary): number {
  return (
    ORDER_PRIORITIES.indexOf(a.priority) - ORDER_PRIORITIES.indexOf(b.priority) ||
    Date.parse(a.scheduledStart) - Date.parse(b.scheduledStart) ||
    a.orderCode.localeCompare(b.orderCode)
  );
}

/**
 * The calendar as it will look after a change, shown until the server answers.
 * Staying technicians keep their confirmation and new ones are pending, so the
 * status follows PRD 6.4 the way `refresh_order_status` will.
 */
export function applyScheduleChange(data: CalendarData, change: ScheduleChange): CalendarData {
  const current = data.entries.filter((entry) => entry.id === change.orderId);
  const template = current[0] ?? data.unassigned.find((order) => order.id === change.orderId);
  if (!template) return data;

  const scheduledEnd = new Date(Date.parse(change.start) + change.minutes * MINUTE_MS).toISOString();
  const confirmations = new Map(current.map((entry) => [entry.technicianId, entry.confirmation]));
  const ids = [...new Set(change.technicianIds)];
  const status: OrderStatus =
    ids.length === 0 ? "new" : ids.every((id) => confirmations.get(id) === "accepted") ? "scheduled" : "waiting";
  const summary: OrderSummary = {
    ...summaryOf(template),
    status,
    scheduledStart: change.start,
    scheduledEnd,
    estimatedMinutes: change.minutes,
  };

  const entries = data.entries.filter((entry) => entry.id !== change.orderId);
  for (const technicianId of ids) {
    entries.push({
      ...summary,
      technicianId,
      confirmation: confirmations.get(technicianId) ?? "pending",
      workState: "not_started",
      startedAt: null,
      finishedAt: null,
      enteredByManager: false,
    });
  }

  const unassigned = data.unassigned.filter((order) => order.id !== change.orderId);
  if (ids.length === 0) unassigned.push(summary);
  unassigned.sort(compareUnassigned);
  return { entries, unassigned };
}
