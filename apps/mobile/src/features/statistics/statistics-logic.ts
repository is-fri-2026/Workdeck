import { format } from 'date-fns';

// Relative import: Vitest runs without a config (CLAUDE.md), so the `@/` alias doesn't resolve.
import { dayKey } from '../../lib/time';
import {
  dayKeyToDate,
  monthIndexOf,
  weekDayKeys,
  yearOf,
  type DayKey,
} from '../calendar/calendar-logic';

// Pure statistics rules (task 005). No React Native imports, so Vitest runs this in Node.

export type WeeklyRow = { week_start: string; completed_orders: number };
export type WeeklyBar = { weekStart: DayKey; label: string; value: number; isCurrent: boolean };

function addDays(key: DayKey, days: number): DayKey {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** Monday keys of every Monday–Sunday week that touches the Ljubljana month containing `now`. */
export function monthWeekStarts(now: Date | string | number): DayKey[] {
  const today = dayKey(now);
  const year = yearOf(today);
  const month = monthIndexOf(today);
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const last = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const starts: DayKey[] = [];
  const end = weekDayKeys(last)[0]!;
  for (let key = weekDayKeys(first)[0]!; key <= end; key = addDays(key, 7)) starts.push(key);
  return starts;
}

/** Monday of the Ljubljana week containing `now`. */
export function currentWeekStart(now: Date | string | number): DayKey {
  return weekDayKeys(dayKey(now))[0]!;
}

/** How many weeks to ask the server for: from the month's first week to the current week, inclusive. */
export function weeksToRequest(now: Date | string | number): number {
  const current = currentWeekStart(now);
  return monthWeekStarts(now).filter((start) => start <= current).length;
}

/** One bar per week; weeks the server did not return (future weeks) show 0. */
export function buildWeeklyBars(
  weekStarts: DayKey[],
  rows: WeeklyRow[],
  currentWeek: DayKey,
): WeeklyBar[] {
  const counts = new Map(rows.map((row) => [row.week_start, row.completed_orders]));
  return weekStarts.map((weekStart) => ({
    weekStart,
    label: weekLabel(weekStart),
    value: counts.get(weekStart) ?? 0,
    isCurrent: weekStart === currentWeek,
  }));
}

/** `26 Oct` */
export function weekLabel(key: DayKey): string {
  return format(dayKeyToDate(key), 'd MMM');
}
