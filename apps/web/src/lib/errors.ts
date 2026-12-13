import type { DenyReason } from "@/lib/access";

/*
 * English messages shown to users. The mobile app keeps a copy of this file
 * (Tech.md 5.3). The codes come from docs/DB.md section 8.1 and from the
 * Edge Functions, which return { code } on failure.
 */

const RATE_LIMIT_CODES = new Set([
  "over_request_rate_limit",
  "over_email_send_rate_limit",
  "over_sms_send_rate_limit",
]);

export const SIGN_IN_FAILED = "Sign-in failed. Try again.";

/** Maps a Supabase Auth error code from a sign-in attempt to a message. */
export function signInErrorMessage(code: string | undefined): string {
  if (code === "invalid_credentials") return "Incorrect email or password.";
  if (code === "user_banned") return "This account has been deactivated.";
  if (code && RATE_LIMIT_CODES.has(code)) {
    return "Too many attempts. Try again in a few minutes.";
  }
  return SIGN_IN_FAILED;
}

/** Why a signed-in account was signed out of the web app. */
export const ACCESS_DENIED_MESSAGES: Record<DenyReason, string> = {
  technician: "Technicians use the Workdeck Android app.",
  not_available: "This account cannot sign in to the web app yet.",
  deactivated: "This account has been deactivated.",
};

/** Codes returned by the database functions and Edge Functions. */
export type ErrorCode =
  | "not_authorized"
  | "company_not_found"
  | "manager_limit_reached"
  | "invalid_input"
  | "invalid_technician"
  | "order_not_found"
  | "invalid_order_state"
  | "appointment_not_started"
  | "invalid_time"
  | "no_signature_reason_required"
  | "open_orders_exist"
  | "name_mismatch"
  | "email_exists"
  | "same_email"
  | "wrong_password"
  | "weak_password"
  | "same_password"
  | "rate_limited"
  | "ban_failed"
  | "unexpected";

const ERROR_MESSAGES: Record<ErrorCode, string> = {
  not_authorized: "This action is not allowed. Reload the page and try again.",
  company_not_found: "This company no longer exists.",
  manager_limit_reached:
    "A company can have at most 3 active managers. Deactivate one before adding another.",
  invalid_input: "Some details are not valid. Check the form and try again.",
  invalid_technician: "A selected technician is no longer active. Reload the page and try again.",
  order_not_found: "This work order no longer exists.",
  invalid_order_state: "This work order can no longer be changed in its current status. Reload the page.",
  appointment_not_started: "The appointment has not started yet. Reload the page.",
  invalid_time: "Check the times. The finish can't be in the future or before the start.",
  no_signature_reason_required: "Enter a reason for no signature.",
  open_orders_exist: "This technician has open work orders. Reassign or finish them first.",
  name_mismatch: "The company name does not match. Type it exactly as shown.",
  email_exists: "An account with this email already exists.",
  same_email: "This is already your email. Enter a different one.",
  wrong_password: "Current password is incorrect.",
  weak_password: "This password is too weak. Choose a longer one.",
  same_password: "Choose a password that is different from your temporary password.",
  rate_limited: "Too many attempts. Try again in a few minutes.",
  ban_failed:
    "The account was deactivated, but blocking its sign-in failed. Try again in a moment.",
  unexpected: "Something went wrong. Try again.",
};

function isErrorCode(code: string): code is ErrorCode {
  return Object.hasOwn(ERROR_MESSAGES, code);
}

/** Maps an error code to a message. An email in the details is named (AD-7). */
export function errorMessage(code: string | undefined, details?: { email?: string }): string {
  if (code === "email_exists" && details?.email) {
    return `An account with the email ${details.email} already exists.`;
  }
  return code && isErrorCode(code) ? ERROR_MESSAGES[code] : ERROR_MESSAGES.unexpected;
}

/** Turns a PostgREST error from an RPC call into a stable code. */
export function rpcErrorCode(error: { code?: string; message?: string }): ErrorCode {
  if (error.message && isErrorCode(error.message)) return error.message;
  // Data exceptions (22xxx) and integrity violations (23xxx) mean bad input.
  if (error.code?.startsWith("22") || error.code?.startsWith("23")) return "invalid_input";
  return "unexpected";
}
