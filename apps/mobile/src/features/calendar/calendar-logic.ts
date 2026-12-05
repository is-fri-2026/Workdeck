import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';

// Relative import: Vitest runs without a config (CLAUDE.md), so the `@/` alias doesn't resolve.
import { APP_TIME_ZONE, dayKey } from '../../lib/time';

// Pure calendar rules (task 004). No React Native imports, so Vitest runs this in Node.
// A day is a Ljubljana calendar date as `yyyy-MM-dd`. Keys never depend on the phone's time zone.

export type DayKey = string;

export const WEEKDAY_HEADERS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

// The week strip and the month picker's day grid lay out 7 columns, so their text grows with the
// system font size only up to this factor. Larger text would no longer fit a column on a narrow
// screen and would break mid-word (Design 5.10).
export const DAY_COLUMN_MAX_FONT_SCALE = 1.3;

function parts(key: DayKey): [year: number, monthIndex: number, day: number] {
  const [y, m, d] = key.split('-').map(Number);
  return [y!, m! - 1, d!];
}

// Calendar-date arithmetic in UTC, where every day is 24 h.
function utcDate(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
}

function keyOf(date: Date): DayKey {
  return date.toISOString().slice(0, 10);
}

export function yearOf(key: DayKey): number {
  return parts(key)[0];
}

export function monthIndexOf(key: DayKey): number {
  return parts(key)[1];
}

/** Noon in Ljubljana on that day: a safe anchor for formatting and ranges, never near a DST switch. */
export function dayKeyToDate(key: DayKey): TZDate {
  const [y, m, d] = parts(key);
  return new TZDate(y, m, d, 12, APP_TIME_ZONE);
}

/** Mid-month noon in Ljubljana, for month labels and `monthRange`. */
export function monthAnchor(year: number, monthIndex: number): TZDate {
  return new TZDate(year, monthIndex, 15, 12, APP_TIME_ZONE);
}

/** The seven days, Monday to Sunday, of the week containing `key`. */
export function weekDayKeys(key: DayKey): DayKey[] {
  const [y, m, d] = parts(key);
  const sinceMonday = (utcDate(y, m, d).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => keyOf(utcDate(y, m, d - sinceMonday + i)));
}

/** Monday-first weeks of a month. Days outside the month are `null`. */
export function monthGrid(year: number, monthIndex: number): (DayKey | null)[][] {
  const leading = (utcDate(year, monthIndex, 1).getUTCDay() + 6) % 7;
  const daysInMonth = utcDate(year, monthIndex + 1, 0).getUTCDate();
  const cells: (DayKey | null)[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(keyOf(utcDate(year, monthIndex, day)));
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (DayKey | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

/** Orders grouped by the Ljubljana day of `scheduled_start`, keeping their order. */
export function groupByDay<T extends { scheduled_start: string }>(orders: T[]): Map<DayKey, T[]> {
  const byDay = new Map<DayKey, T[]>();
  for (const order of orders) {
    const key = dayKey(order.scheduled_start);
    const list = byDay.get(key);
    if (list) list.push(order);
    else byDay.set(key, [order]);
  }
  return byDay;
}

/** The picker covers the previous, current and next calendar year (task 004, decision 13). */
export function pickerYearBounds(todayKey: DayKey): { min: number; max: number } {
  const year = yearOf(todayKey);
  return { min: year - 1, max: year + 1 };
}

/** `Mon` */
export function weekdayShort(key: DayKey): string {
  return format(dayKeyToDate(key), 'EEE');
}

/** `11` */
export function dayNumber(key: DayKey): string {
  return String(parts(key)[2]);
}

/** `Wednesday, 11 November`, for screen readers. */
export function dayA11yLabel(key: DayKey): string {
  return format(dayKeyToDate(key), 'EEEE, d MMMM');
}

/** `Nov` */
export function monthShort(monthIndex: number): string {
  return format(monthAnchor(2000, monthIndex), 'MMM');
}
