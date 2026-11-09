// Relative import, so Vitest can run this file without a path alias.
import type { Tables } from "./database.types";

/** The profile fields that decide web access. */
export type AccessProfile = Pick<
  Tables<"profiles">,
  "role" | "must_change_password" | "deactivated_at"
>;

/**
 * Why an account cannot use the web app. These are also the only values that
 * `/sign-out?reason=` and `/login?reason=` accept.
 */
export const DENY_REASONS = ["not_available", "deactivated", "technician"] as const;
export type DenyReason = (typeof DENY_REASONS)[number];

/** Where an allowed account lands. A temporary password lands on the change screen. */
export type WebHome = "/admin" | "/dashboard" | "/change-password";

export type WebAccess =
  | { allow: true; home: WebHome }
  | { allow: false; reason: DenyReason };

/**
 * Decides whether a signed-in account may use the web app, and where it lands.
 * The checks run in this order:
 *
 * 1. No profile: the account was not set up, so it is denied.
 * 2. Deactivated: denied, whatever the role.
 * 3. Technician: denied, because technicians use the Android app (AC-2).
 * 4. Temporary password: allowed only to change it first (AC-3).
 * 5. Administrator: `/admin`. Manager: `/dashboard`.
 */
export function resolveWebAccess(profile: AccessProfile | null): WebAccess {
  if (!profile) return { allow: false, reason: "not_available" };
  if (profile.deactivated_at !== null) return { allow: false, reason: "deactivated" };
  if (profile.role === "technician") return { allow: false, reason: "technician" };
  if (profile.must_change_password) return { allow: true, home: "/change-password" };

  switch (profile.role) {
    case "system_admin":
      return { allow: true, home: "/admin" };
    case "manager":
      return { allow: true, home: "/dashboard" };
  }
}

/** Checks untrusted input, such as a query parameter, against the fixed list. */
export function isDenyReason(value: unknown): value is DenyReason {
  return (
    typeof value === "string" &&
    (DENY_REASONS as readonly string[]).includes(value)
  );
}
