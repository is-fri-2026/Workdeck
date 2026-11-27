import { tz, TZDate } from "@date-fns/tz";
import {
  addDays,
  addMonths,
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
} from "date-fns";

/*
 * Dates and times in the one system time zone (A-17, Tech.md 11). Vercel runs
 * in UTC and browsers can be anywhere, so every function names the zone.
 * The mobile app keeps a copy of this file with the same names.
 */

export const APP_TIME_ZONE = "Europe/Ljubljana";

const inAppZone = tz(APP_TIME_ZONE);

type DateInput = string | number | Date;

/** "8 Nov 2026" */
export function formatDate(value: DateInput): string {
  return format(value, "d MMM yyyy", { in: inAppZone });
}

/** "8 Nov 2026, 14:05" (24-hour time) */
export function formatDateTime(value: DateInput): string {
  return format(value, "d MMM yyyy, HH:mm", { in: inAppZone });
}

/** "Today, 14:05", "Yesterday, 09:30", or the full date and time. */
export function formatRelativeDateTime(value: DateInput, now: DateInput = new Date()): string {
  const time = format(value, "HH:mm", { in: inAppZone });
  if (isSameDay(value, now, { in: inAppZone })) return `Today, ${time}`;
  if (isSameDay(value, subDays(now, 1, { in: inAppZone }), { in: inAppZone })) {
    return `Yesterday, ${time}`;
  }
  return formatDateTime(value);
}

/** A Postgres `time` value such as "08:00:00" as "08:00". */
export function formatTimeOfDay(value: string): string {
  return value.slice(0, 5);
}

/**
 * The half-open Ljubljana day [from, to) as ISO strings for Postgres timestamptz.
 * Handles the 23-hour and 25-hour days around DST transitions.
 */
export function dayRange(date: Date = new Date()): { from: string; to: string } {
  const dayStart = startOfDay(new TZDate(date, APP_TIME_ZONE));
  const nextDayStart = startOfDay(addDays(dayStart, 1));
  return { from: dayStart.toISOString(), to: nextDayStart.toISOString() };
}

/** TZDate.toISOString() keeps the zone offset, so instants are normalized to UTC. */
function utc(date: Date): string {
  return new Date(date.getTime()).toISOString();
}

/** "14:05" in Ljubljana time (24-hour). */
export function formatTime(value: DateInput): string {
  return format(value, "HH:mm", { in: inAppZone });
}

/** "2 h 30 min", "45 min", "3 h". Whole minutes, rounded down. */
export function formatDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.floor(totalSeconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A "yyyy-MM-dd" string as the start of that day in Ljubljana, or null if it is not a real date. */
function parseDay(value: string): TZDate | null {
  const match = DAY_PATTERN.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new TZDate(year, month - 1, day, APP_TIME_ZONE);
  const real = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return real ? date : null;
}

function dayString(date: Date): string {
  return format(date, "yyyy-MM-dd", { in: inAppZone });
}

/** Today as "yyyy-MM-dd" in Ljubljana. */
export function todayString(now: Date | number = new Date()): string {
  return dayString(new TZDate(new Date(now), APP_TIME_ZONE));
}

/** The Ljubljana calendar month containing `date`, as a half-open range. */
export function monthRange(date: Date = new Date()): { from: string; to: string } {
  const start = startOfMonth(new TZDate(date, APP_TIME_ZONE));
  const next = startOfMonth(addMonths(start, 1));
  return { from: utc(start), to: utc(next) };
}

/** The Monday-based Ljubljana week containing `date`, as a half-open range (A-17). */
export function weekRange(date: Date = new Date()): { from: string; to: string; monday: string } {
  const start = startOfWeek(new TZDate(date, APP_TIME_ZONE), { weekStartsOn: 1 });
  const next = startOfDay(addDays(start, 7));
  return { from: utc(start), to: utc(next), monday: dayString(start) };
}

/**
 * The Monday ("yyyy-MM-dd") of the week named by a `?week=` value. A missing
 * or invalid value, and any future week, give the current week.
 */
export function parseWeekParam(raw: string | undefined, now: Date = new Date()): string {
  const current = startOfWeek(new TZDate(now, APP_TIME_ZONE), { weekStartsOn: 1 });
  const parsed = raw ? parseDay(raw) : null;
  if (!parsed) return dayString(current);
  const monday = startOfWeek(parsed, { weekStartsOn: 1 });
  return monday > current ? dayString(current) : dayString(monday);
}

/** The Monday `weeks` weeks after (or before, when negative) the given Monday. */
export function shiftWeek(monday: string, weeks: number): string {
  const start = parseDay(monday) ?? startOfWeek(new TZDate(new Date(), APP_TIME_ZONE), { weekStartsOn: 1 });
  return dayString(addDays(start, weeks * 7));
}

/** The seven "yyyy-MM-dd" days of the week that starts on `monday`. */
export function weekDays(monday: string): string[] {
  const start = parseDay(monday) ?? startOfWeek(new TZDate(new Date(), APP_TIME_ZONE), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, index) => dayString(addDays(start, index)));
}

/** The range of a week from its Monday string. */
export function weekRangeFromMonday(monday: string): { from: string; to: string; monday: string } {
  return weekRange(parseDay(monday) ?? new Date());
}

/** "9 – 15 Nov 2026" or "28 Dec 2026 – 3 Jan 2027". */
export function formatWeekLabel(monday: string): string {
  const days = weekDays(monday);
  const first = parseDay(days[0]);
  const last = parseDay(days[6]);
  if (!first || !last) return monday;
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  return sameMonth
    ? `${format(first, "d", { in: inAppZone })} – ${format(last, "d MMM yyyy", { in: inAppZone })}`
    : `${format(first, "d MMM yyyy", { in: inAppZone })} – ${format(last, "d MMM yyyy", { in: inAppZone })}`;
}

/** "Mon", "Tue" for a "yyyy-MM-dd" day. */
export function formatWeekdayShort(day: string): string {
  const date = parseDay(day);
  return date ? format(date, "EEE", { in: inAppZone }) : day;
}

/** The ISO start of a "yyyy-MM-dd" day in Ljubljana, or undefined for invalid input. */
export function dayStartIso(day: string): string | undefined {
  const date = parseDay(day);
  return date ? utc(date) : undefined;
}

/** The ISO start of the day after a "yyyy-MM-dd" day, so a "to" date includes that whole day. */
export function nextDayStartIso(day: string): string | undefined {
  const date = parseDay(day);
  return date ? utc(startOfDay(addDays(date, 1))) : undefined;
}

/** A date ("yyyy-MM-dd") and a 24-hour time ("HH:mm") in Ljubljana as an ISO instant. */
export function zonedDateTimeToIso(date: string, time: string): string {
  const day = parseDay(date);
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!day || !match) throw new RangeError("Invalid date or time");
  const instant = new TZDate(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    Number(match[1]),
    Number(match[2]),
    0,
    0,
    APP_TIME_ZONE,
  );
  return utc(instant);
}

/**
 * A date filter as one label: "Any date", "12 Nov 2026", "12 – 15 Nov 2026",
 * "From 12 Nov 2026", or "Until 15 Nov 2026". Both ends are "yyyy-MM-dd" or "".
 */
export function formatDayRange(from: string, to: string): string {
  const first = from ? parseDay(from) : null;
  const last = to ? parseDay(to) : null;
  if (!first && !last) return "Any date";
  if (first && !last) return `From ${formatDate(first)}`;
  if (!first && last) return `Until ${formatDate(last)}`;
  if (!first || !last) return "Any date";
  if (dayString(first) === dayString(last)) return formatDate(first);
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  return sameMonth
    ? `${format(first, "d", { in: inAppZone })} – ${formatDate(last)}`
    : `${formatDate(first)} – ${formatDate(last)}`;
}

/** "Monday, 9 Nov" for a "yyyy-MM-dd" day. */
export function formatDayLong(day: string): string {
  const date = parseDay(day);
  return date ? format(date, "EEEE, d MMM", { in: inAppZone }) : day;
}

/** "Thursday, 12 November 2026" */
export function formatFullDate(value: DateInput): string {
  return format(value, "EEEE, d MMMM yyyy", { in: inAppZone });
}

/**
 * The same wall-clock time on the previous Ljubljana day, the end of the
 * "same time yesterday" window (A-42). Around a DST change the gap is 23 or
 * 25 hours, not 24.
 */
export function sameTimeYesterday(now: Date = new Date()): Date {
  return new Date(subDays(new TZDate(now, APP_TIME_ZONE), 1).getTime());
}

/** The last `count` Ljubljana days as "yyyy-MM-dd", oldest first and ending today. */
export function lastDays(count: number, now: Date = new Date()): string[] {
  const today = startOfDay(new TZDate(now, APP_TIME_ZONE));
  return Array.from({ length: count }, (_, index) => dayString(subDays(today, count - 1 - index)));
}

/** "Good morning", "Good afternoon" or "Good evening" for the hour in Ljubljana (A-46). */
export function greeting(now: Date = new Date()): string {
  const hour = Number(format(now, "H", { in: inAppZone }));
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}
