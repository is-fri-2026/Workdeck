import { z } from "zod";

/*
 * Field rules shared by the company and manager schemas. The Edge Functions
 * and the database check the same rules again (decision 23, AD-8).
 */

// International format: +, the country code, then digits.
export const PHONE_PATTERN = /^\+[1-9]\d{6,14}$/;
export const PHONE_HINT = "International format, for example +38640123456.";
const PHONE_FORMAT_ERROR = "Use the international format, for example +38640123456.";

/** Spaces and dashes are removed before the phone number is checked and saved. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s-]+/g, "");
}

export function requiredText(message: string, max: number) {
  return z
    .string()
    .trim()
    .min(1, { error: message })
    .max(max, { error: `Use at most ${max} characters.` });
}

export const emailField = z
  .string()
  .trim()
  .max(254, { error: "Use at most 254 characters." })
  .pipe(z.email({ error: "Enter a valid email address." }));

export const phoneField = z
  .string()
  .trim()
  .min(1, { error: "Enter a phone number." })
  .refine((value) => PHONE_PATTERN.test(normalizePhone(value)), { error: PHONE_FORMAT_ERROR });

export const optionalPhoneField = z
  .string()
  .trim()
  .refine((value) => value === "" || PHONE_PATTERN.test(normalizePhone(value)), {
    error: PHONE_FORMAT_ERROR,
  });
