import { z } from "zod";
import { ORDER_CATEGORIES, ORDER_PRIORITIES, type OrderCategory, type OrderPriority } from "@/lib/labels";
import { zonedDateTimeToIso } from "@/lib/time";
import { requiredText } from "./fields";

/*
 * The Create work order form (PRD 6.1, A-16). The database checks the same
 * rules again, and a failed check returns invalid_input.
 */

export const MAX_CHECKLIST_ITEMS = 20;
export const MAX_CHECKLIST_LABEL = 200;

// Digits, spaces, and + - / ( ), with 6 to 15 digits (decision: contact number).
const CONTACT_CHARACTERS = /^[0-9 +\-/()]+$/;

const contactNumber = z
  .string()
  .trim()
  .min(1, { error: "Enter a contact number." })
  .max(30, { error: "Use at most 30 characters." })
  .refine((value) => CONTACT_CHARACTERS.test(value), {
    error: "Use digits, spaces, and + - / ( ) only.",
  })
  .refine((value) => {
    const digits = value.replace(/\D/g, "").length;
    return digits >= 6 && digits <= 15;
  }, { error: "Enter 6 to 15 digits." });

export const orderFormSchema = z.object({
  job_title: requiredText("Enter a job title.", 120),
  client_name: requiredText("Enter the client's name.", 120),
  client_address: requiredText("Enter the client's address.", 200),
  contact_number: contactNumber,
  description: z.string().trim().max(2000, { error: "Use at most 2,000 characters." }),
  priority: z.enum(ORDER_PRIORITIES, { error: "Choose a priority." }),
  // "" is the empty form value. It is refused below, so a category is required.
  category: z
    .union([z.enum(ORDER_CATEGORIES), z.literal("")])
    .refine((value) => value !== "", { error: "Choose a category." }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Choose a date." }),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "Enter a start time." }),
  minutes: z
    .number({ error: "Choose a duration." })
    .int()
    .min(15, { error: "Choose a duration." })
    .max(480, { error: "Choose a duration." }),
  technician_ids: z.array(z.uuid()).max(100),
  checklist: z
    .array(z.string().trim().max(MAX_CHECKLIST_LABEL, { error: `Use at most ${MAX_CHECKLIST_LABEL} characters.` }))
    .max(MAX_CHECKLIST_ITEMS, { error: `At most ${MAX_CHECKLIST_ITEMS} checklist items.` }),
});

/** What the form holds: the category is "" until one is chosen. */
export type OrderFormInput = z.input<typeof orderFormSchema>;
/** What a valid form produces. */
export type OrderFormValues = z.output<typeof orderFormSchema>;

export function emptyOrderForm(technicianId: string, today: string): OrderFormInput {
  return {
    job_title: "",
    client_name: "",
    client_address: "",
    contact_number: "",
    description: "",
    priority: "normal" satisfies OrderPriority,
    category: "",
    date: today,
    time: "",
    minutes: 60,
    technician_ids: [technicianId],
    checklist: [],
  };
}

/** The arguments of `create_work_order` from validated form values. */
export function toCreateOrderArgs(values: OrderFormValues) {
  return {
    p_job_title: values.job_title.trim(),
    p_client_name: values.client_name.trim(),
    p_client_address: values.client_address.trim(),
    p_contact_number: values.contact_number.trim(),
    p_description: values.description.trim(),
    p_priority: values.priority,
    p_category: values.category satisfies OrderCategory,
    p_scheduled_start: zonedDateTimeToIso(values.date, values.time),
    p_estimated_minutes: values.minutes,
    p_technician_ids: values.technician_ids,
    p_checklist: values.checklist.map((label) => label.trim()).filter(Boolean),
  };
}
