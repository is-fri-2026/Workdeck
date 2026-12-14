import { DURATION_OPTIONS } from "../labels";
import {
  MAX_CHECKLIST_ITEMS,
  MAX_CHECKLIST_LABEL,
  orderFormSchema,
  type OrderFormInput,
} from "../schemas/work-order";
import { dayStartIso, todayString } from "../time";
import { bookedMinutes, conflictsAt, findFreeSlots, slotStart, type BusyRow, type WorkHours } from "./schedule";
import type {
  ExtractedFields,
  OrderProposal,
  ProposalConflict,
  ProposalFields,
  ProposalTechnician,
  SubmittedProposal,
} from "./schemas";

/*
 * Checks the agent's answer in code before the manager sees it (A-49 to A-52,
 * Tech.md 7.6). The model is never taken at its word: technicians, contact
 * numbers, durations and free time are all verified here.
 */

export type TechnicianInfo = { id: string; name: string; specializations: string[] };

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DEFAULT_MINUTES = 60;
const MAX_ALTERNATIVES = 2;
const PHONE_RUN = /\+?\d[\d\s\-/().]*\d/g;

/** What the agent says when it did not finish with a proposal. */
export const NO_AGENT_ANSWER: SubmittedProposal = {
  date: null,
  time: null,
  technicians: [],
  alternatives: [],
  suggested_slot: null,
  summary: "",
};

function clip(value: string | null | undefined, max: number): string {
  return (value ?? "").trim().slice(0, max);
}

function digitsOf(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * The contact number, only when its digits appear in one number of the
 * description, so a made-up number never reaches the form (A-52).
 */
export function contactFromText(contact: string | null, text: string): string {
  const value = clip(contact, 30);
  const digits = digitsOf(value);
  if (digits.length < 6) return "";
  const runs = text.match(PHONE_RUN) ?? [];
  return runs.some((run) => digitsOf(run).includes(digits)) ? value : "";
}

/** A duration on the form's 15-minute grid, from 15 minutes to 8 hours. */
export function snapMinutes(value: number | null): number {
  if (value === null || !Number.isFinite(value)) return DEFAULT_MINUTES;
  const min = DURATION_OPTIONS[0].value;
  const max = DURATION_OPTIONS[DURATION_OPTIONS.length - 1].value;
  return Math.min(max, Math.max(min, Math.round(value / 15) * 15));
}

function validDate(value: string | null, today: string): string {
  return value && dayStartIso(value) && value >= today ? value : "";
}

function validTime(value: string | null): string {
  return value && TIME_PATTERN.test(value) ? value : "";
}

/** The date and time the description gives, when both are valid and not before today. Kept as given (A-51). */
export function givenSlot(
  extracted: ExtractedFields,
  today: string,
): { date: string; time: string; start: string } | null {
  const date = validDate(extracted.date, today);
  const time = validTime(extracted.time);
  const start = date && time ? slotStart(date, time) : null;
  return start ? { date, time, start } : null;
}

/**
 * The proposal the manager sees, built from the extracted fields and the
 * agent's answer. `busy` must cover the proposed day and, when the
 * description gives a time, the slot search from that day. `notes` say what
 * the check changed, for "What the agent checked".
 */
export function sanitizeProposal(input: {
  text: string;
  extracted: ExtractedFields;
  submitted: SubmittedProposal;
  technicians: TechnicianInfo[];
  busy: BusyRow[];
  hours: WorkHours;
  fixedTechnicianId: string | null;
  now: Date;
}): { proposal: Omit<OrderProposal, "steps">; notes: string[] } {
  const { text, extracted, submitted, busy, hours, now } = input;
  const today = todayString(now);
  const notes: string[] = [];
  const byId = new Map(input.technicians.map((technician) => [technician.id, technician]));
  const fixed = input.fixedTechnicianId ? (byId.get(input.fixedTechnicianId) ?? null) : null;

  const contact = contactFromText(extracted.contact_number, text);
  if (extracted.contact_number && !contact) notes.push("Removed a contact number that is not in the description.");

  // A date and time from the description are kept (A-51). Otherwise the agent chose them.
  const given = givenSlot(extracted, today);
  const date = given ? given.date : validDate(submitted.date, today);
  const time = given ? given.time : validTime(submitted.time);
  const minutes = snapMinutes(extracted.minutes);
  const start = date && time ? slotStart(date, time) : null;

  const fields: ProposalFields = {
    job_title: clip(extracted.job_title, 120),
    client_name: clip(extracted.client_name, 120),
    client_address: clip(extracted.client_address, 200),
    contact_number: contact,
    description: clip(extracted.description, 2000),
    priority: extracted.priority ?? "normal",
    category: extracted.category ?? "",
    date,
    time,
    minutes,
    checklist: extracted.checklist
      .map((label) => clip(label, MAX_CHECKLIST_LABEL))
      .filter(Boolean)
      .slice(0, MAX_CHECKLIST_ITEMS),
  };

  const isFree = (id: string, at: string | null) => at === null || conflictsAt(busy, id, at, minutes).length === 0;
  const toTechnician = (technician: TechnicianInfo, reason: string, day: string): ProposalTechnician => ({
    id: technician.id,
    name: technician.name,
    specializations: technician.specializations,
    reason: clip(reason, 400),
    bookedMinutes: day ? bookedMinutes(busy, technician.id, day) : 0,
  });
  const reasonFor = (id: string, fallback: string) =>
    submitted.technicians.find((pick) => pick.technician_id === id)?.reason || fallback;

  // Known technicians only, each once.
  const seen = new Set<string>();
  const picks = (list: SubmittedProposal["technicians"]) =>
    list.filter((pick) => {
      if (!byId.has(pick.technician_id) || seen.has(pick.technician_id)) return false;
      seen.add(pick.technician_id);
      return true;
    });

  let technicians: ProposalTechnician[];
  if (fixed) {
    technicians = [toTechnician(fixed, reasonFor(fixed.id, "Assigned from this technician's profile."), date)];
    seen.add(fixed.id);
  } else {
    const known = picks(submitted.technicians);
    const unknown = submitted.technicians.length - known.length;
    if (unknown > 0) notes.push(`Dropped ${unknown} technician ${unknown === 1 ? "ID" : "IDs"} that the company does not have.`);
    const free = known.filter((pick) => isFree(pick.technician_id, start));
    if (free.length < known.length) notes.push("Dropped a technician who is not free at that time.");
    technicians = free.map((pick) => toTechnician(byId.get(pick.technician_id)!, pick.reason, date));
  }

  const alternatives = fixed
    ? []
    : picks(submitted.alternatives)
        .filter((pick) => start !== null && isFree(pick.technician_id, start))
        .slice(0, MAX_ALTERNATIVES)
        .map((pick) => toTechnician(byId.get(pick.technician_id)!, pick.reason, date));

  const conflicts: ProposalConflict[] = start
    ? technicians.flatMap((technician) =>
        conflictsAt(busy, technician.id, start, minutes).map((row) => ({
          technicianId: technician.id,
          technicianName: technician.name,
          orderCode: row.order_code,
          jobTitle: row.job_title,
          start: row.start,
          end: row.end,
        })),
      )
    : [];

  // The nearest free slot, only when the description gives a time and nobody
  // suitable is free then (A-51). The agent says who is suitable, and code
  // picks the time, so it is the free start nearest to the requested one.
  let suggestedSlot: OrderProposal["suggestedSlot"] = null;
  const slot = submitted.suggested_slot;
  if (given && (technicians.length === 0 || conflicts.length > 0)) {
    const candidates = fixed
      ? [{ technician_id: fixed.id, reason: reasonFor(fixed.id, "Free at this time.") }]
      : (slot?.technicians ?? []).filter((pick) => byId.has(pick.technician_id));
    const [nearest] =
      candidates.length > 0
        ? findFreeSlots({
            busy,
            technicianIds: [...new Set(candidates.map((pick) => pick.technician_id))],
            minutes,
            fromDate: given.date,
            now,
            hours,
            near: given.start,
            limit: 1,
          })
        : [];
    if (nearest) {
      suggestedSlot = {
        date: nearest.date,
        time: nearest.time,
        technicians: nearest.technicianIds.map((id) =>
          toTechnician(byId.get(id)!, candidates.find((pick) => pick.technician_id === id)!.reason, nearest.date),
        ),
      };
      if (slot && (slot.date !== nearest.date || slot.time !== nearest.time)) {
        notes.push(`Moved the suggested slot to the nearest free time, ${nearest.date} at ${nearest.time}.`);
      }
    } else if (slot) {
      notes.push("Dropped a suggested slot that is not free.");
    }
  }

  return {
    proposal: {
      fields,
      technicians,
      alternatives,
      conflicts,
      suggestedSlot,
      summary: clip(submitted.summary, 600),
      fixedTechnicianId: fixed?.id ?? null,
    },
    notes,
  };
}

/** The Create work order form values of a proposal. */
export function proposalToForm(proposal: OrderProposal): OrderFormInput {
  const { checklist, ...fields } = proposal.fields;
  return {
    ...fields,
    technician_ids: proposal.technicians.map((technician) => technician.id),
    checklist: checklist.map((label) => ({ id: null, label })),
  };
}

/** The fields that stop Create order: missing or invalid, by the form's own rules (A-52, A-54). */
export function proposalProblems(proposal: OrderProposal): Set<keyof ProposalFields> {
  const result = orderFormSchema.safeParse(proposalToForm(proposal));
  if (result.success) return new Set();
  return new Set(
    result.error.issues
      .map((issue) => issue.path[0])
      .filter((key): key is keyof ProposalFields => typeof key === "string" && key in proposal.fields),
  );
}

/** Puts an alternative in place of the first proposed technician (A-55). */
export function swapTechnician(proposal: OrderProposal, alternativeIndex: number): OrderProposal {
  const alternative = proposal.alternatives[alternativeIndex];
  if (!alternative) return proposal;
  const [replaced, ...rest] = proposal.technicians;
  const alternatives = proposal.alternatives.filter((_, index) => index !== alternativeIndex);
  return {
    ...proposal,
    technicians: [alternative, ...rest],
    alternatives: replaced ? [replaced, ...alternatives] : alternatives,
  };
}

/**
 * Adds an alternative to the proposed technicians, at the end (A-55).
 * Alternatives are free at the slot, so the conflicts stay as they are.
 */
export function addTechnician(proposal: OrderProposal, alternativeIndex: number): OrderProposal {
  const alternative = proposal.alternatives[alternativeIndex];
  if (!alternative) return proposal;
  return {
    ...proposal,
    technicians: [...proposal.technicians, alternative],
    alternatives: proposal.alternatives.filter((_, index) => index !== alternativeIndex),
  };
}

/**
 * Returns a proposed technician to the front of the alternatives (A-55). The
 * last technician and the one fixed by the profile stay.
 */
export function removeTechnician(proposal: OrderProposal, technicianId: string): OrderProposal {
  const removed = proposal.technicians.find((technician) => technician.id === technicianId);
  if (!removed || proposal.technicians.length < 2 || technicianId === proposal.fixedTechnicianId) return proposal;
  return {
    ...proposal,
    technicians: proposal.technicians.filter((technician) => technician.id !== technicianId),
    alternatives: [removed, ...proposal.alternatives],
    conflicts: proposal.conflicts.filter((conflict) => conflict.technicianId !== technicianId),
  };
}

/** Moves the order to the suggested slot with its free technicians (A-51). */
export function applySuggestedSlot(proposal: OrderProposal): OrderProposal {
  const slot = proposal.suggestedSlot;
  if (!slot) return proposal;
  return {
    ...proposal,
    fields: { ...proposal.fields, date: slot.date, time: slot.time },
    technicians: slot.technicians,
    alternatives: [],
    conflicts: [],
    suggestedSlot: null,
  };
}
