import { z } from "zod";
import { emailField, normalizePhone, optionalPhoneField, requiredText } from "./fields";

/** One manager: in the Add company form, and in Add manager. */
export const managerSchema = z.object({
  full_name: requiredText("Enter the manager's full name.", 100),
  email: emailField,
  phone: optionalPhoneField,
});

export type ManagerValues = z.infer<typeof managerSchema>;

/** Add manager to an existing company (ADM-3). */
export const addManagerSchema = managerSchema.extend({
  company_id: z.uuid({ error: "Choose a company." }),
});

export type AddManagerValues = z.infer<typeof addManagerSchema>;

export const EMPTY_MANAGER: ManagerValues = { full_name: "", email: "", phone: "" };

/** The body the Edge Functions expect, with the phone normalized. */
export function toManagerPayload(values: ManagerValues) {
  const phone = normalizePhone(values.phone.trim());
  return {
    full_name: values.full_name.trim(),
    email: values.email.trim().toLowerCase(),
    phone: phone === "" ? null : phone,
  };
}
