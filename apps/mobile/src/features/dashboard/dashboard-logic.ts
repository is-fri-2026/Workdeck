// Relative import: Vitest runs without a config (CLAUDE.md), so the `@/` alias doesn't resolve.
import { ljubljanaHour } from '../../lib/time';

// Pure dashboard rules (task 002). No React Native imports, so Vitest runs this in Node.

type OrderStatus = 'new' | 'waiting' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
type Confirmation = 'pending' | 'accepted' | 'decline_requested';
type WorkState = 'not_started' | 'working' | 'on_break' | 'finished';

export type DashboardOrder = {
  status: OrderStatus;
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

/** Assigned = list size, Completed = status Completed, Open = Assigned − Completed. */
export function summarize(orders: DashboardOrder[]) {
  const assigned = orders.length;
  const completed = orders.filter((o) => o.status === 'completed').length;
  return { assigned, completed, open: assigned - completed };
}
