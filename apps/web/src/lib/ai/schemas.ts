import { z } from "zod";
import { ORDER_CATEGORIES, ORDER_PRIORITIES, type OrderCategory, type OrderPriority } from "../labels";

/*
 * The shapes of AI order drafting (MGR-19). The model fills the first two, and
 * code checks them before the manager sees anything (Tech.md 7.6).
 */

/** The length of a description, in characters. */
export const AI_TEXT_MIN = 10;
export const AI_TEXT_MAX = 2000;

/** Step 1: the order fields the description states. Whatever it does not state is null. */
export const extractedFieldsSchema = z.object({
  job_title: z.string().nullable().describe("A short English name for the job, at most 120 characters."),
  client_name: z
    .string()
    .nullable()
    .describe("The client's name exactly as written. Null when the description does not give it."),
  client_address: z
    .string()
    .nullable()
    .describe("The client's address exactly as written. Null when the description does not give it."),
  contact_number: z
    .string()
    .nullable()
    .describe("The client's phone number exactly as written. Null when the description does not give it."),
  description: z
    .string()
    .nullable()
    .describe("The details of the work for the technician, in English, at most 2000 characters."),
  priority: z.enum(ORDER_PRIORITIES).nullable(),
  category: z.enum(ORDER_CATEGORIES).nullable(),
  date: z.string().nullable().describe("The appointment day as yyyy-MM-dd. Null when no day is given."),
  time: z.string().nullable().describe("The start time as HH:mm on a 24-hour clock. Null when no time is given."),
  minutes: z
    .number()
    .int()
    .nullable()
    .describe("The duration in minutes when stated, otherwise an estimate for this kind of job, from 15 to 480."),
  technician_count: z
    .number()
    .int()
    .nullable()
    .describe("How many technicians the description asks for. Null when it does not say."),
  technician_names: z.array(z.string()).describe("Names of technicians the description asks for, if any."),
  required_skills: z
    .array(z.string())
    .describe("The skills the job needs, such as Air conditioning, Heating or Electrical."),
  checklist: z.array(z.string()).describe("Up to 8 short, concrete steps for the technician on site, in English."),
});

export type ExtractedFields = z.infer<typeof extractedFieldsSchema>;

const pickSchema = z.object({
  technician_id: z.string().describe("An id returned by list_technicians."),
  reason: z
    .string()
    .describe("One or two sentences: the skill match, that the technician is free, and their booked time that day."),
});

/** Step 2: the agent's final answer, the input of the submit_proposal tool. */
export const submitProposalSchema = z.object({
  date: z.string().nullable().describe("The appointment day as yyyy-MM-dd."),
  time: z.string().nullable().describe("The start time as HH:mm."),
  technicians: z.array(pickSchema).describe("The proposed technicians. Empty when nobody suitable is free."),
  alternatives: z
    .array(pickSchema)
    .describe("Up to 2 other technicians who are also free at that time, best first. Empty only when nobody else is free."),
  suggested_slot: z
    .object({
      date: z.string(),
      time: z.string(),
      technicians: z.array(pickSchema),
    })
    .nullable()
    .describe("Only when the description gave a time and nobody suitable is free then: the nearest free slot."),
  summary: z.string().describe("One or two sentences for the manager about the proposal."),
});

export type SubmittedProposal = z.infer<typeof submitProposalSchema>;

/** The proposal shown to the manager. Text fields are "" when the description did not give them. */
export type ProposalFields = {
  job_title: string;
  client_name: string;
  client_address: string;
  contact_number: string;
  description: string;
  priority: OrderPriority;
  category: OrderCategory | "";
  date: string;
  time: string;
  minutes: number;
  checklist: string[];
};

export type ProposalTechnician = {
  id: string;
  name: string;
  specializations: string[];
  reason: string;
  /** Minutes already booked on the appointment day. */
  bookedMinutes: number;
};

export type ProposalConflict = {
  technicianId: string;
  technicianName: string;
  orderCode: string;
  jobTitle: string;
  start: string;
  end: string;
};

export type ProposalSlot = { date: string; time: string; technicians: ProposalTechnician[] };

/** One line of "What the agent checked" (A-55). */
export type AgentStep = { label: string; detail: string };

export type OrderProposal = {
  fields: ProposalFields;
  technicians: ProposalTechnician[];
  /** Other free technicians, best first, that the manager can swap in or add (A-55). */
  alternatives: ProposalTechnician[];
  /** Overlaps of the proposed technicians, computed in code. Only a technician fixed by the profile can have any. */
  conflicts: ProposalConflict[];
  /** The nearest free slot when nobody suitable is free at the given time (A-51). */
  suggestedSlot: ProposalSlot | null;
  summary: string;
  steps: AgentStep[];
  /** The technician whose profile this is, who is always kept (A-50). */
  fixedTechnicianId: string | null;
};
