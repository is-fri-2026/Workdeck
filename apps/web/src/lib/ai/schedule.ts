import { tz, TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";
import type { ConfirmationState } from "../labels";
import { APP_TIME_ZONE, dayStartIso, todayString, zonedDateTimeToIso } from "../time";

/*
 * Busy time and free slots for AI order drafting (A-49, A-51). Pure functions
 * over the rows the agent reads, so code, not the model, decides whether a
 * technician is free. All days are "yyyy-MM-dd" in Ljubljana (A-17).
 */

const inAppZone = tz(APP_TIME_ZONE);
const MINUTE_MS = 60_000;
const SLOT_STEP_MINUTES = 15;
/** How far the slot search may look for its working days, in calendar days. */
export const MAX_SEARCH_DAYS = 31;

/** One assignment of a technician to an open order (`waiting`, `scheduled`, `in_progress`). */
export type BusyRow = {
  technician_id: string;
  order_code: string;
  job_title: string;
  /** ISO instants. */
  start: string;
  end: string;
  confirmation: ConfirmationState;
};

/** ISO weekdays (1 = Monday) and one start and end time ("HH:mm"). */
export type WorkHours = { days: number[]; start: string; end: string };

/** Used when the company has not set working days and hours (A-51). */
export const DEFAULT_WORK_HOURS: WorkHours = { days: [1, 2, 3, 4, 5], start: "08:00", end: "16:00" };

export type FreeSlot = { date: string; time: string; technicianIds: string[] };

/** Two half-open ranges overlap. Ranges that only touch do not. */
export function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** The ISO start of a Ljubljana date and time, or null when either is not valid. */
export function slotStart(date: string, time: string): string | null {
  try {
    return zonedDateTimeToIso(date, time);
  } catch {
    return null;
  }
}

/** A technician's busy rows that overlap [start, start + minutes). */
export function conflictsAt(busy: BusyRow[], technicianId: string, start: string, minutes: number): BusyRow[] {
  const from = Date.parse(start);
  const to = from + minutes * MINUTE_MS;
  return busy.filter(
    (row) =>
      row.technician_id === technicianId && overlaps(from, to, Date.parse(row.start), Date.parse(row.end)),
  );
}

/** Minutes a technician has booked on open orders that start on a Ljubljana day (A-50). */
export function bookedMinutes(busy: BusyRow[], technicianId: string, day: string): number {
  return busy
    .filter((row) => row.technician_id === technicianId && todayString(new Date(row.start)) === day)
    .reduce((sum, row) => sum + Math.round((Date.parse(row.end) - Date.parse(row.start)) / MINUTE_MS), 0);
}

function parseDay(day: string): TZDate {
  const iso = dayStartIso(day);
  if (!iso) throw new RangeError(`Invalid day: ${day}`);
  return new TZDate(iso, APP_TIME_ZONE);
}

/** The day `count` days after (or before, when negative) a day. */
export function shiftDay(day: string, count: number): string {
  return format(addDays(parseDay(day), count), "yyyy-MM-dd", { in: inAppZone });
}

/** The ISO weekday of a day, 1 = Monday. */
export function isoWeekday(day: string): number {
  return Number(format(parseDay(day), "i", { in: inAppZone }));
}

function toMinutes(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * One free start per working day (A-51). It searches `workingDays` working
 * days from `fromDate`, never before today, in 15-minute steps within working
 * hours. The whole appointment must end within working hours, and at least
 * `needed` of the technicians must be free for all of it. Starts before `now`
 * are skipped.
 *
 * Without `near`, each day gives its earliest free start, earliest day first.
 * With `near`, the requested start as an ISO instant, each day gives the free
 * start nearest to it, before or after, and the nearest slot comes first. A
 * tie goes to the earlier start.
 */
export function findFreeSlots(input: {
  busy: BusyRow[];
  technicianIds: string[];
  minutes: number;
  fromDate: string;
  now: Date;
  hours: WorkHours;
  needed?: number;
  workingDays?: number;
  limit?: number;
  near?: string | null;
}): FreeSlot[] {
  const { busy, technicianIds, minutes, now, hours } = input;
  const needed = Math.max(1, input.needed ?? 1);
  const workingDays = input.workingDays ?? 5;
  const limit = input.limit ?? 3;
  const dayStart = toMinutes(hours.start);
  const dayEnd = toMinutes(hours.end);
  if (dayStart === null || dayEnd === null || hours.days.length === 0 || technicianIds.length < needed) return [];

  const target = input.near ? Date.parse(input.near) : null;
  const today = todayString(now);
  const found: { slot: FreeSlot; distance: number }[] = [];
  let day = input.fromDate > today ? input.fromDate : today;
  let searched = 0;

  // Without a target, the first days already hold the earliest slots. With
  // one, every searched day is ranked, because the nearest can be on any.
  for (
    let step = 0;
    step < MAX_SEARCH_DAYS && searched < workingDays && (target !== null || found.length < limit);
    step++
  ) {
    if (hours.days.includes(isoWeekday(day))) {
      searched++;
      let best: { slot: FreeSlot; distance: number } | null = null;
      for (let minute = dayStart; minute + minutes <= dayEnd; minute += SLOT_STEP_MINUTES) {
        const time = toTime(minute);
        const start = zonedDateTimeToIso(day, time);
        const at = Date.parse(start);
        if (at < now.getTime()) continue;
        const free = technicianIds.filter((id) => conflictsAt(busy, id, start, minutes).length === 0);
        if (free.length < needed) continue;
        const distance = target === null ? 0 : Math.abs(at - target);
        if (!best || distance < best.distance) best = { slot: { date: day, time, technicianIds: free }, distance };
        // Later starts on this day are only farther from the target, or later than the earliest.
        if (target === null || at >= target) break;
      }
      if (best) found.push(best);
    }
    day = shiftDay(day, 1);
  }
  // The sort is stable, so without a target the days keep their order.
  return found
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map(({ slot }) => slot);
}
