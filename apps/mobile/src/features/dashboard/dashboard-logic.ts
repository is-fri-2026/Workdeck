// Relative import: Vitest runs without a config (CLAUDE.md), so the `@/` alias doesn't resolve.
import { ljubljanaHour } from '../../lib/time';

// Pure dashboard rules (task 002). No React Native imports, so Vitest runs this in Node.

type OrderStatus = 'new' | 'waiting' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
type Confirmation = 'pending' | 'accepted' | 'decline_requested';
type WorkState = 'not_started' | 'working' | 'on_break' | 'finished';
export type Priority = 'urgent' | 'high' | 'normal' | 'low';

// Most urgent first. Also the order of the options in the filter popup.
export const PRIORITIES: Priority[] = ['urgent', 'high', 'normal', 'low'];

export type DashboardOrder = {
  status: OrderStatus;
  priority: Priority;
  scheduled_start: string;
  // Embedded with `!inner` and filtered to my row, so this holds my assignment only.
  order_technicians: { confirmation: Confirmation; work_state: WorkState }[];
};

/** "Good morning" 05:00–11:59, "Good afternoon" 12:00–17:59, otherwise "Good evening" (Ljubljana). */
export function greetingFor(date: Date): string {
  const hour = ljubljanaHour(date);
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}

/** First letter of the first and last word, e.g. "Marko Novak" → "MN". */
export function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = words[0]!;
  const last = words.length > 1 ? words[words.length - 1]! : '';
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}

/** Home order (A-70): open before completed, then by priority, then by appointment start. */
export function sortHomeOrders<
  T extends Pick<DashboardOrder, 'status' | 'priority' | 'scheduled_start'>,
>(orders: T[]): T[] {
  return [...orders].sort(
    (a, b) =>
      Number(a.status === 'completed') - Number(b.status === 'completed') ||
      PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) ||
      Date.parse(a.scheduled_start) - Date.parse(b.scheduled_start),
  );
}

/** Home filter (A-71). Nothing selected shows everything. */
export function filterByPriority<T extends Pick<DashboardOrder, 'priority'>>(
  orders: T[],
  selected: Priority[],
): T[] {
  return selected.length === 0 ? orders : orders.filter((o) => selected.includes(o.priority));
}

// Slovenian legal forms, also written with spaces ("d. o. o.") or without the last dot.
const LEGAL_FORM = /(^|[\s,])(d\.\s*o\.\s*o|d\.\s*n\.\s*o|d\.\s*d|s\.\s*p|k\.\s*d)\.?(?=[\s,]|$)/gi;

// A cased letter (Latin, with diacritics) or a digit. Quotes, punctuation and emoji never
// become an initial.
function isLetterOrDigit(char: string): boolean {
  return /\d/.test(char) || char.toLowerCase() !== char.toUpperCase();
}

/**
 * Client tile: "Hotel Central d.o.o." → "HC", a single word → its first 2 letters ("FRI" → "FR").
 * Empty when no letter or digit is left, and the tile then shows the category icon instead.
 */
export function clientInitials(clientName: string): string {
  const words = clientName
    .replace(LEGAL_FORM, ' ')
    .split(/[\s,]+/)
    .map((word) => Array.from(word).filter(isLetterOrDigit))
    .filter((chars) => chars.length > 0);
  const [first = [], second] = words;
  return (second ? first[0]! + second[0]! : first.slice(0, 2).join('')).toUpperCase();
}

/** Assigned = list size, Completed = status Completed, Open = Assigned − Completed. */
export function summarize(orders: DashboardOrder[]) {
  const assigned = orders.length;
  const completed = orders.filter((o) => o.status === 'completed').length;
  return { assigned, completed, open: assigned - completed };
}
