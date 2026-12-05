import { z } from "zod";
import { isCountryCode } from "@/lib/countries";
import { emailField, normalizePhone, phoneField, requiredText } from "./fields";
import { managerSchema, toManagerPayload } from "./manager";

/*
 * The Add company and Edit company forms (decisions 4 to 8, AD-4). The
 * schemas only validate. toCompanyPayload normalizes the values once, for
 * the Edge Function and the database function.
 */

export const MAX_MANAGERS = 3;

// 24-hour time (Design.md 8). "8:00" is accepted and saved as "08:00".
const TIME_PATTERN = /^([01]?\d|2[0-3]):[0-5]\d$/;

const timeField = z
  .string()
  .trim()
  .refine((value) => value === "" || TIME_PATTERN.test(value), {
    error: "Enter a 24-hour time, such as 08:00.",
  });

/** "8:00" becomes "08:00", the form the database and Edge Function expect. */
export function padTime(value: string): string {
  const [hours, minutes] = value.trim().split(":");
  return `${hours.padStart(2, "0")}:${minutes}`;
}

function toMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

const companyFields = {
  name: requiredText("Enter the company name.", 200),
  industry: requiredText("Enter the industry.", 100),
  // Returns a plain boolean, not a type predicate, so the form value stays a
  // string (empty until a country is chosen).
  country_code: z
    .string()
    .refine((value): boolean => isCountryCode(value), { error: "Choose a country." }),
  city: requiredText("Enter the city.", 100),
  address: requiredText("Enter the address.", 200),
  phone: phoneField,
  email: emailField,
  // ISO weekdays, 1 = Monday. Informational only (decision 7).
  working_days: z.array(z.number().int().min(1).max(7)),
  work_start: timeField,
  work_end: timeField,
};

type WorkingHours = { work_start: string; work_end: string };

/** Working hours need both a start and an end, with the end after the start. */
function checkWorkingHours(value: WorkingHours, ctx: z.RefinementCtx) {
  const start = value.work_start.trim();
  const end = value.work_end.trim();
  if (start && !end) {
    ctx.addIssue({ code: "custom", path: ["work_end"], message: "Enter an end time." });
  } else if (!start && end) {
    ctx.addIssue({ code: "custom", path: ["work_start"], message: "Enter a start time." });
  } else if (
    start &&
    end &&
    TIME_PATTERN.test(start) &&
    TIME_PATTERN.test(end) &&
    toMinutes(end) <= toMinutes(start)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["work_end"],
      message: "The end time must be after the start time.",
    });
  }
}

export const companySchema = z.object(companyFields).superRefine(checkWorkingHours);

export type CompanyValues = z.infer<typeof companySchema>;

/** Add company: the company plus 0 to 3 managers, saved together (AD-6). */
export const createCompanySchema = z
  .object({
    ...companyFields,
    managers: z.array(managerSchema).max(MAX_MANAGERS, {
      error: `Add at most ${MAX_MANAGERS} managers.`,
    }),
  })
  .superRefine(checkWorkingHours)
  .superRefine((value, ctx) => {
    const seen = new Set<string>();
    value.managers.forEach((manager, index) => {
      const email = manager.email.trim().toLowerCase();
      if (!email) return;
      if (seen.has(email)) {
        ctx.addIssue({
          code: "custom",
          path: ["managers", index, "email"],
          message: "Each manager needs a different email.",
        });
      }
      seen.add(email);
    });
  });

export type CreateCompanyValues = z.infer<typeof createCompanySchema>;

export const EMPTY_COMPANY: CompanyValues = {
  name: "",
  industry: "",
  country_code: "",
  city: "",
  address: "",
  phone: "",
  email: "",
  working_days: [],
  work_start: "",
  work_end: "",
};

/** The company fields as the Edge Function and update_company expect them. */
export function toCompanyPayload(values: CompanyValues) {
  const days = [...new Set(values.working_days)].sort((a, b) => a - b);
  return {
    name: values.name.trim(),
    industry: values.industry.trim(),
    country_code: values.country_code,
    city: values.city.trim(),
    address: values.address.trim(),
    phone: normalizePhone(values.phone.trim()),
    email: values.email.trim().toLowerCase(),
    working_days: days.length > 0 ? days : null,
    work_start: values.work_start.trim() ? padTime(values.work_start) : null,
    work_end: values.work_end.trim() ? padTime(values.work_end) : null,
  };
}

export function toCreateCompanyPayload(values: CreateCompanyValues) {
  return {
    ...toCompanyPayload(values),
    managers: values.managers.map(toManagerPayload),
  };
}

/** A stored company as form values, for Edit company. */
export function companyToValues(company: {
  name: string;
  industry: string;
  country_code: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  working_days: number[] | null;
  work_start: string | null;
  work_end: string | null;
}): CompanyValues {
  return {
    name: company.name,
    industry: company.industry,
    country_code: company.country_code,
    city: company.city,
    address: company.address,
    phone: company.phone,
    email: company.email,
    working_days: company.working_days ?? [],
    work_start: company.work_start?.slice(0, 5) ?? "",
    work_end: company.work_end?.slice(0, 5) ?? "",
  };
}
