import { tz } from "@date-fns/tz";
import { format, isSameDay, subDays } from "date-fns";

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
