import { z } from "zod";
import { emailField, normalizePhone, optionalPhoneField, requiredText } from "./fields";

const specialization = z
  .string()
  .trim()
  .min(1, { error: "Enter a specialization." })
  .max(50, { error: "Use at most 50 characters." });

export const MAX_SPECIALIZATIONS = 3;

export const specializationsField = z
  .array(specialization)
  .min(1, { error: "Add at least one specialization." })
  .max(MAX_SPECIALIZATIONS, { error: `At most ${MAX_SPECIALIZATIONS} specializations.` })
  .refine(
    (items) =>
      new Set(items.map((s) => s.toLowerCase())).size === items.length,
    { error: "Specializations must be unique (ignoring letter case)." },
  );

export const addTechnicianSchema = z.object({
  full_name: requiredText("Enter the technician's full name.", 100),
  email: emailField,
  phone: optionalPhoneField,
  specializations: specializationsField,
});

export type AddTechnicianValues = z.infer<typeof addTechnicianSchema>;

export const EMPTY_TECHNICIAN: AddTechnicianValues = {
  full_name: "",
  email: "",
  phone: "",
  specializations: [],
};

export function toTechnicianPayload(values: AddTechnicianValues) {
  const phone = normalizePhone(values.phone.trim());
  return {
    role: "technician" as const,
    full_name: values.full_name.trim(),
    email: values.email.trim().toLowerCase(),
    phone: phone === "" ? null : phone,
    specializations: values.specializations.map((s) => s.trim()),
  };
}
