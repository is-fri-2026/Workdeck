import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';

// Time helpers (Tech.md 11). Pure: no React Native imports, so Vitest runs it in Node.
// Keep the names and behavior identical to the web copy once it exists (Tech.md 5.3).

export const APP_TIME_ZONE = 'Europe/Ljubljana';

type DateInput = Date | string | number;

function inAppZone(date: DateInput): TZDate {
  return new TZDate(new Date(date), APP_TIME_ZONE);
}

/** Half-open `[from, to)` range of the Ljubljana calendar day containing `date`, as ISO strings. */
export function dayRange(date: DateInput): { from: string; to: string } {
  const d = inAppZone(date);
  const from = new TZDate(d.getFullYear(), d.getMonth(), d.getDate(), APP_TIME_ZONE);
  const to = new TZDate(d.getFullYear(), d.getMonth(), d.getDate() + 1, APP_TIME_ZONE);
  // Plain UTC ISO strings (TZDate.toISOString would keep the +01:00 offset form).
  return { from: new Date(from.getTime()).toISOString(), to: new Date(to.getTime()).toISOString() };
}

// A TZDate as a plain UTC ISO string (TZDate.toISOString would keep the offset form).
function utcIso(date: TZDate): string {
  return new Date(date.getTime()).toISOString();
}

/** Half-open `[Monday 00:00, next Monday 00:00)` range of the Ljubljana week containing `date`. */
export function weekRange(date: DateInput): { from: string; to: string } {
  const d = inAppZone(date);
  const monday = d.getDate() - ((d.getDay() + 6) % 7);
  const from = new TZDate(d.getFullYear(), d.getMonth(), monday, APP_TIME_ZONE);
  const to = new TZDate(d.getFullYear(), d.getMonth(), monday + 7, APP_TIME_ZONE);
  return { from: utcIso(from), to: utcIso(to) };
}

/** Half-open `[1st 00:00, next 1st 00:00)` range of the Ljubljana month containing `date`. */
export function monthRange(date: DateInput): { from: string; to: string } {
  const d = inAppZone(date);
  const from = new TZDate(d.getFullYear(), d.getMonth(), 1, APP_TIME_ZONE);
  const to = new TZDate(d.getFullYear(), d.getMonth() + 1, 1, APP_TIME_ZONE);
  return { from: utcIso(from), to: utcIso(to) };
}

/** `November 2026` */
export function formatMonthYear(date: DateInput): string {
  return format(inAppZone(date), 'MMMM yyyy');
}

/** Ljubljana calendar day as `2026-11-10`, for query keys. */
export function dayKey(date: DateInput): string {
  return format(inAppZone(date), 'yyyy-MM-dd');
}

/** Hour of day (0-23) in Ljubljana. */
export function ljubljanaHour(date: DateInput): number {
  return inAppZone(date).getHours();
}

/** 24-hour time in Ljubljana, e.g. `08:30`. */
export function formatTime(date: DateInput): string {
  return format(inAppZone(date), 'HH:mm');
}

/**
 * `Just now`, `5 min ago`, `3 h ago`, `Yesterday, 14:20`, `10 Nov, 09:30` or, from another
 * year, `10 Nov 2025, 09:30`. Days and years are Ljubljana calendar days and years.
 */
export function formatRelativeTime(date: DateInput, now: DateInput = new Date()): string {
  const then = inAppZone(date);
  const today = inAppZone(now);
  const minutes = Math.floor((today.getTime() - then.getTime()) / 60_000);

  // A time in the future (device clock behind the server) also reads as "Just now".
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (dayKey(then) === dayKey(today)) return `${Math.floor(minutes / 60)} h ago`;

  const yesterday = new TZDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1,
    APP_TIME_ZONE,
  );
  if (dayKey(then) === dayKey(yesterday)) return `Yesterday, ${formatTime(then)}`;

  return format(then, then.getFullYear() === today.getFullYear() ? 'd MMM, HH:mm' : 'd MMM yyyy, HH:mm');
}

/** `08:30 – 10:30` */
export function formatTimeRange(start: DateInput, end: DateInput): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** `Monday, 10 November 2026` */
export function formatLongDate(date: DateInput): string {
  return format(inAppZone(date), 'EEEE, d MMMM yyyy');
}

/** `01:24:15` — elapsed seconds as a ticking clock. Negative values clamp to zero. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/** `1 h 05 min 32 s`, `45 min 10 s`, `32 s` — worked time to the second, for statistics (A-74). */
export function formatDurationExact(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) return `${hours} h ${pad(minutes)} min ${pad(seconds)} s`;
  if (minutes > 0) return `${minutes} min ${pad(seconds)} s`;
  return `${seconds} s`;
}

/** `2 h 30 min`, `2 h 00 min`, `45 min` — a stored duration. */
export function formatDuration(totalSeconds: number): string {
  const totalMinutes = Math.max(0, Math.round(totalSeconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const mm = String(minutes).padStart(2, '0');
  return hours > 0 ? `${hours} h ${mm} min` : `${minutes} min`;
}
