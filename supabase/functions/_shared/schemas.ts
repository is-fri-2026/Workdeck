/**
 * Input schemas for the Edge Functions. The web app validates the same rules
 * in apps/web/src/lib/schemas/, and the database checks them again.
 */
import { z } from "npm:zod@4";

// International format: +, the country code, then digits (decision 23).
const PHONE_PATTERN = /^\+[1-9][0-9]{6,14}$/;
const TIME_PATTERN = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

/** Spaces and dashes are removed before the format check. */
function normalizePhone(value: string): string {
  return value.replace(/[\s-]+/g, "");
}

const text = (max: number) => z.string().trim().min(1).max(max);

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

const phone = z.string().transform(normalizePhone).pipe(z.string().regex(PHONE_PATTERN));

const optionalPhone = z
  .string()
  .nullish()
  .transform((value) => normalizePhone(value ?? ""))
  .pipe(z.union([z.literal(""), z.string().regex(PHONE_PATTERN)]))
  .transform((value) => value || null);

const time = z
  .string()
  .regex(TIME_PATTERN)
  .nullish()
  .transform((value) => value ?? null);

export const managerInput = z.object({
  full_name: text(100),
  email,
  phone: optionalPhone,
});

export const createCompanyBody = z
  .object({
    name: text(200),
    industry: text(100),
    country_code: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
    city: text(100),
    address: text(200),
    phone,
    email,
    working_days: z
      .array(z.number().int().min(1).max(7))
      .max(7)
      .nullish()
      .transform((days) => (days?.length ? [...new Set(days)].sort((a, b) => a - b) : null)),
    work_start: time,
    work_end: time,
    managers: z.array(managerInput).max(3).default([]),
  })
  .refine((body) => (body.work_start === null) === (body.work_end === null), {
    message: "Working hours need both a start and an end.",
  })
  .refine((body) => !body.work_start || !body.work_end || body.work_end > body.work_start, {
    message: "Working hours must end after they start.",
  })
  .refine(
    (body) => new Set(body.managers.map((manager) => manager.email)).size === body.managers.length,
    { message: "Each manager needs a different email." },
  );

const specialization = z.string().trim().min(1).max(50);

const specializations = z
  .array(specialization)
  .min(1)
  .max(3)
  .refine(
    (items) =>
      new Set(items.map((s) => s.toLowerCase())).size === items.length,
    { message: "Specializations must be unique (ignoring letter case)." },
  );

const managerAccountBody = managerInput.extend({
  role: z.literal("manager").default("manager"),
  company_id: z.uuid(),
});

const technicianAccountBody = z.object({
  role: z.literal("technician"),
  company_id: z.uuid(),
  full_name: text(100),
  email,
  phone: optionalPhone,
  specializations,
});

export const createAccountBody = z.discriminatedUnion("role", [
  managerAccountBody,
  technicianAccountBody,
]);

export const userIdBody = z.object({
  user_id: z.uuid(),
});

// ADM-5: the typed name is compared in SQL, which raises name_mismatch.
export const deleteCompanyBody = z.object({
  company_id: z.uuid(),
  confirm_name: text(200),
});

// Bcrypt reads at most 72 bytes, so longer passwords are refused.
export const changePasswordBody = z.object({
  password: z.string().min(8).max(72),
});

// Profile settings (A-79): the current password is checked, so it is never trimmed or shortened.
export const changeOwnPasswordBody = z.object({
  current_password: z.string().min(1).max(72),
  new_password: z.string().min(8).max(72),
});
