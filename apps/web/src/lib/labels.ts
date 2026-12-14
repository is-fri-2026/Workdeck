import type { Database } from "@/lib/database.types";
import { formatDuration } from "./time";

/*
 * English labels for database values. Typed as Record over the generated
 * enums, so a new enum value fails `pnpm typecheck` until it has a label
 * (Tech.md 5.3). The mobile app keeps a copy of this file.
 */

type Enums = Database["public"]["Enums"];
export type AppRole = Enums["app_role"];
export type ActivityAction = Enums["activity_action"];

export const ROLE_LABELS: Record<AppRole, string> = {
  system_admin: "Administrator",
  manager: "Manager",
  technician: "Technician",
};

export const ACTIVITY_ACTION_LABELS: Record<ActivityAction, string> = {
  company_created: "Company created",
  company_updated: "Company updated",
  company_deleted: "Company deleted",
  user_created: "Account created",
  user_deactivated: "Account deactivated",
  password_reset: "Password reset",
  password_changed: "Password changed",
  signed_in: "Signed in",
};

export type AvailabilityState = Enums["availability_state"];

export const AVAILABILITY_LABELS: Record<AvailabilityState, string> = {
  on_site: "On site",
  on_break: "On break",
  available: "Available",
};

export type OrderStatus = Enums["order_status"];
export type OrderPriority = Enums["order_priority"];
export type OrderCategory = Enums["order_category"];
export type ConfirmationState = Enums["confirmation_state"];
export type WorkState = Enums["work_state"];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: "New",
  waiting: "Waiting",
  scheduled: "Scheduled",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ORDER_PRIORITY_LABELS: Record<OrderPriority, string> = {
  urgent: "Urgent",
  high: "High",
  normal: "Normal",
  low: "Low",
};

export const ORDER_CATEGORY_LABELS: Record<OrderCategory, string> = {
  service: "Service",
  installation: "Installation",
  breakdown: "Breakdown",
  inspection: "Inspection",
  administration: "Administration",
};

export const CONFIRMATION_LABELS: Record<ConfirmationState, string> = {
  pending: "Pending",
  accepted: "Accepted",
  decline_requested: "Decline requested",
};

export const WORK_STATE_LABELS: Record<WorkState, string> = {
  not_started: "Not started",
  working: "Working",
  on_break: "On break",
  finished: "Finished",
};

export const ORDER_STATUSES = Object.keys(ORDER_STATUS_LABELS) as OrderStatus[];
export const ORDER_PRIORITIES = Object.keys(ORDER_PRIORITY_LABELS) as OrderPriority[];
export const ORDER_CATEGORIES = Object.keys(ORDER_CATEGORY_LABELS) as OrderCategory[];

/**
 * Status groups for the order list and the dashboard (A-3, A-44). Open is
 * every order that is not completed or cancelled, and Active leaves out New.
 */
export const ORDER_STATUS_GROUPS = {
  open: ["new", "waiting", "scheduled", "in_progress"],
  active: ["waiting", "scheduled", "in_progress"],
} as const satisfies Record<string, readonly OrderStatus[]>;
export type OrderStatusGroup = keyof typeof ORDER_STATUS_GROUPS;

export const ORDER_STATUS_GROUP_LABELS: Record<OrderStatusGroup, string> = {
  open: "Open",
  active: "Active",
};

export const ORDER_STATUS_GROUP_NAMES = Object.keys(ORDER_STATUS_GROUPS) as OrderStatusGroup[];

/** Estimated duration choices: 15 minutes to 8 hours in 15-minute steps (decision 17). */
export const DURATION_OPTIONS: { value: number; label: string }[] = Array.from(
  { length: 32 },
  (_, index) => {
    const minutes = (index + 1) * 15;
    return { value: minutes, label: formatDuration(minutes * 60) };
  },
);

/** The field names `update_company` reports in `details.changed_fields`. */
export const COMPANY_FIELDS = [
  "name",
  "industry",
  "country_code",
  "city",
  "address",
  "phone",
  "email",
  "working_days",
  "working_hours",
] as const;
export type CompanyField = (typeof COMPANY_FIELDS)[number];

export const COMPANY_FIELD_LABELS: Record<CompanyField, string> = {
  name: "Name",
  industry: "Industry",
  country_code: "Country",
  city: "City",
  address: "Address",
  phone: "Phone",
  email: "Email",
  working_days: "Working days",
  working_hours: "Working hours",
};

export function isCompanyField(value: unknown): value is CompanyField {
  return typeof value === "string" && (COMPANY_FIELDS as readonly string[]).includes(value);
}

/** ISO weekdays, starting on Monday (A-17). */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const WEEKDAY_LABELS: Record<Weekday, { short: string; long: string }> = {
  1: { short: "Mon", long: "Monday" },
  2: { short: "Tue", long: "Tuesday" },
  3: { short: "Wed", long: "Wednesday" },
  4: { short: "Thu", long: "Thursday" },
  5: { short: "Fri", long: "Friday" },
  6: { short: "Sat", long: "Saturday" },
  7: { short: "Sun", long: "Sunday" },
};

function isWeekday(value: number): value is Weekday {
  return (WEEKDAYS as readonly number[]).includes(value);
}

/**
 * Working days as short text: runs of three or more days become a range, so
 * {1,2,3,4,5} reads "Mon–Fri" and {1,3,5} reads "Mon, Wed, Fri".
 */
export function formatWeekdays(days: readonly number[] | null | undefined): string | null {
  const sorted = [...new Set(days ?? [])].filter(isWeekday).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  if (sorted.length === 7) return "Every day";

  const runs: Weekday[][] = [];
  for (const day of sorted) {
    const run = runs.at(-1);
    if (run && day === run[run.length - 1] + 1) run.push(day);
    else runs.push([day]);
  }

  return runs
    .flatMap((run) =>
      run.length >= 3
        ? [`${WEEKDAY_LABELS[run[0]].short}–${WEEKDAY_LABELS[run[run.length - 1]].short}`]
        : run.map((day) => WEEKDAY_LABELS[day].short),
    )
    .join(", ");
}

/** "1 manager", "2 managers", "3 companies". The admin screens use only regular nouns. */
export function pluralize(count: number, noun: string): string {
  if (count === 1) return `${count} ${noun}`;
  const plural = /[^aeiou]y$/.test(noun) ? `${noun.slice(0, -1)}ies` : `${noun}s`;
  return `${count} ${plural}`;
}
