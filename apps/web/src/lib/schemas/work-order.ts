import { z } from "zod";
import { ORDER_CATEGORIES, ORDER_PRIORITIES, type OrderCategory, type OrderPriority } from "@/lib/labels";
import { formatTime, todayString, zonedDateTimeToIso } from "@/lib/time";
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
  // An item with an ID is an existing one, so it keeps its tick when edited.
  checklist: z
    .array(
      z.object({
        id: z.uuid().nullable(),
        label: z.string().trim().max(MAX_CHECKLIST_LABEL, { error: `Use at most ${MAX_CHECKLIST_LABEL} characters.` }),
      }),
    )
    .max(MAX_CHECKLIST_ITEMS, { error: `At most ${MAX_CHECKLIST_ITEMS} checklist items.` }),
});

/** Editing uses the same fields and rules as creating. */
export const editOrderSchema = orderFormSchema;

/** What the form holds: the category is "" until one is chosen. */
export type OrderFormInput = z.input<typeof orderFormSchema>;
/** What a valid form produces. */
export type OrderFormValues = z.output<typeof orderFormSchema>;

/** A blank form. Without a technician ID nobody is preselected. */
export function emptyOrderForm(today: string, technicianId?: string): OrderFormInput {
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
    technician_ids: technicianId ? [technicianId] : [],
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
    p_checklist: values.checklist.map((item) => item.label.trim()).filter(Boolean),
  };
}

/** The arguments of `update_work_order` from validated form values. */
export function toUpdateOrderArgs(orderId: string, values: OrderFormValues) {
  const args = toCreateOrderArgs(values);
  return {
    p_order_id: orderId,
    p_job_title: args.p_job_title,
    p_client_name: args.p_client_name,
    p_client_address: args.p_client_address,
    p_contact_number: args.p_contact_number,
    p_description: args.p_description,
    p_priority: args.p_priority,
    p_category: args.p_category,
    p_scheduled_start: args.p_scheduled_start,
    p_estimated_minutes: args.p_estimated_minutes,
  };
}

/** The `set_checklist_items` payload. The database drops blank labels. */
export function toChecklistPayload(values: OrderFormValues) {
  return values.checklist.map((item) => ({ id: item.id, label: item.label.trim() }));
}

/** A stored order, as the Edit form needs it. */
export type EditableOrder = {
  job_title: string;
  client_name: string;
  client_address: string;
  contact_number: string;
  description: string | null;
  priority: OrderPriority;
  category: OrderCategory;
  scheduled_start: string;
  estimated_minutes: number | null;
  technician_ids: string[];
  checklist: { id: string; label: string }[];
};

/** What the Edit form starts with. */
export function orderToForm(order: EditableOrder): OrderFormInput {
  return {
    job_title: order.job_title,
    client_name: order.client_name,
    client_address: order.client_address,
    contact_number: order.contact_number,
    description: order.description ?? "",
    priority: order.priority,
    category: order.category,
    date: todayString(new Date(order.scheduled_start)),
    time: formatTime(order.scheduled_start),
    minutes: order.estimated_minutes ?? 60,
    technician_ids: order.technician_ids,
    checklist: order.checklist.map((item) => ({ id: item.id, label: item.label })),
  };
}
