import type { Database } from "@/lib/database.types";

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
  user_created: "Account created",
  user_deactivated: "Account deactivated",
  password_reset: "Password reset",
  password_changed: "Password changed",
  signed_in: "Signed in",
};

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
