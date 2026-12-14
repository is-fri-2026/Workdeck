import type { GoogleLanguageModelOptions } from "@ai-sdk/google";
import type { SupabaseClient } from "@supabase/supabase-js";
import { generateText, hasToolCall, isStepCount, Output, tool } from "ai";
import { z } from "zod";
// Relative paths, not "@/", so scripts/verify.ts can load this outside Next (Tech.md 7.6).
import type { Database } from "../database.types";
import { formatWeekdays, type ConfirmationState } from "../labels";
import {
  dayStartIso,
  formatDayLong,
  formatDuration,
  formatFullDate,
  formatTime,
  formatTimeOfDay,
  todayString,
} from "../time";
import { withModelFallback } from "./fallback";
import { draftingModelIds } from "./model";
import { givenSlot, NO_AGENT_ANSWER, sanitizeProposal, snapMinutes, type TechnicianInfo } from "./proposal";
import {
  bookedMinutes,
  conflictsAt,
  DEFAULT_WORK_HOURS,
  findFreeSlots,
  MAX_SEARCH_DAYS,
  shiftDay,
  slotStart,
  type BusyRow,
  type WorkHours,
} from "./schedule";
import {
  extractedFieldsSchema,
  submitProposalSchema,
  type AgentStep,
  type ExtractedFields,
  type OrderProposal,
} from "./schemas";

/*
 * AI order drafting (MGR-19, Tech.md 7.6). Step 1 extracts the fields, step 2
 * is an agent with read-only tools, and step 3 checks its answer in code.
 * Nothing here writes: the order is saved only by createWorkOrder, after the
 * manager confirms (A-48). There is no `server-only` import, so
 * scripts/verify.ts can call it with a signed-in client.
 */

type Client = SupabaseClient<Database>;

/** One limit for the whole draft. Gemini on the free tier often needs more than 45 s under load. */
const TIMEOUT_MS = 90_000;
/** A model slower than this for one call makes way for the next (Tech.md 7.6). */
const EXTRACT_ATTEMPT_MS = 20_000;
const AGENT_ATTEMPT_MS = 40_000;
const MAX_AGENT_STEPS = 6;
const OPEN_STATUSES = ["waiting", "scheduled", "in_progress"] as const;

/** Gemini 3 thinks deeply by default, which is too slow for a form. Drafting needs little of it. */
const PROVIDER_OPTIONS = {
  google: { thinkingConfig: { thinkingLevel: "low" } } satisfies GoogleLanguageModelOptions,
};

async function loadTechnicians(supabase: Client, companyId: string): Promise<TechnicianInfo[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, specializations")
    .eq("company_id", companyId)
    .eq("role", "technician")
    .is("deactivated_at", null)
    .order("full_name");
  if (error) throw new Error(`Could not load the technicians: ${error.message}`);
  return (data ?? []).map((row) => ({ id: row.id, name: row.full_name, specializations: row.specializations ?? [] }));
}

/** The company's working days and hours, or Monday to Friday 08:00 to 16:00 (A-51, A-66). */
export async function loadWorkHours(supabase: Client, companyId: string): Promise<WorkHours> {
  const { data } = await supabase
    .from("companies")
    .select("working_days, work_start, work_end")
    .eq("id", companyId)
    .maybeSingle();
  const hasHours = Boolean(data?.work_start && data?.work_end);
  return {
    days: data?.working_days?.length ? data.working_days : DEFAULT_WORK_HOURS.days,
    start: hasHours ? formatTimeOfDay(data!.work_start!) : DEFAULT_WORK_HOURS.start,
    end: hasHours ? formatTimeOfDay(data!.work_end!) : DEFAULT_WORK_HOURS.end,
  };
}

/** Assignments on open orders that overlap [fromIso, toIso), whatever the confirmation (A-49). */
async function loadBusy(supabase: Client, companyId: string, fromIso: string, toIso: string): Promise<BusyRow[]> {
  const { data, error } = await supabase
    .from("order_technicians")
    .select("technician_id, confirmation, work_orders!inner(order_code, job_title, scheduled_start, scheduled_end, status)")
    .eq("company_id", companyId)
    .in("work_orders.status", [...OPEN_STATUSES])
    .lt("work_orders.scheduled_start", toIso)
    .gt("work_orders.scheduled_end", fromIso);
  if (error) throw new Error(`Could not load the schedules: ${error.message}`);
  return (data ?? []).map((row) => ({
    technician_id: row.technician_id,
    confirmation: row.confirmation as ConfirmationState,
    order_code: row.work_orders.order_code ?? "",
    job_title: row.work_orders.job_title,
    start: row.work_orders.scheduled_start,
    end: row.work_orders.scheduled_end,
  }));
}

/** The range from the start of the first day to the end of the last, for loadBusy. */
function daysWindow(days: string[]): { from: string; to: string } | null {
  const valid = days.filter((day) => dayStartIso(day)).sort();
  if (valid.length === 0) return null;
  // One extra day covers appointments that run past midnight.
  const from = dayStartIso(valid[0])!;
  const to = dayStartIso(shiftDay(valid[valid.length - 1], 2))!;
  return { from, to };
}

function describeFound(fields: ExtractedFields): string {
  const checks: [string, unknown][] = [
    ["job title", fields.job_title],
    ["client name", fields.client_name],
    ["address", fields.client_address],
    ["contact number", fields.contact_number],
    ["date", fields.date],
    ["start time", fields.time],
  ];
  const found = checks.filter(([, value]) => value).map(([name]) => name);
  const missing = checks.filter(([, value]) => !value).map(([name]) => name);
  const parts = [found.length > 0 ? `Found the ${found.join(", ")}.` : "Found no order details."];
  if (missing.length > 0) parts.push(`Not in the description: ${missing.join(", ")}.`);
  return parts.join(" ");
}

function checkSummary(proposal: Omit<OrderProposal, "steps">, notes: string[]): string {
  const parts = [...notes];
  if (proposal.technicians.length === 0) parts.push("No technician is proposed.");
  else if (!proposal.fields.date || !proposal.fields.time) parts.push("There is no appointment time to check against.");
  else if (proposal.conflicts.length > 0) parts.push("The technician has an overlapping order at that time.");
  else parts.push("Every proposed technician is free at that time.");
  return parts.join(" ");
}

function extractInstructions(now: Date): string {
  return [
    "You turn a manager's description of a field service job into work order fields for Workdeck.",
    `Today is ${formatFullDate(now)} (${todayString(now)}), and the time is ${formatTime(now)} in Ljubljana.`,
    "Rules:",
    "- Write job_title, description and checklist in English.",
    "- Copy client_name, client_address and contact_number exactly as written. When the description does not give one, return null. Never invent a name, an address or a phone number.",
    "- Resolve days such as 'tomorrow' or 'next Monday' against today's date. Never return a day before today.",
    "- Return a time only when the description gives a start time.",
    "- category: service is regular maintenance, installation is new equipment, breakdown is something broken or not working, inspection is checks or measurements, administration is office work.",
    "- priority: urgent only when the description says urgent or emergency; high when the client is without an essential service; low only when it says so; otherwise normal.",
    "- minutes: the stated duration, otherwise a realistic estimate for this job in 15-minute steps.",
  ].join("\n");
}

function agentInstructions(input: {
  now: Date;
  hours: WorkHours;
  fields: ExtractedFields;
  minutes: number;
  fixed: TechnicianInfo | null;
}): string {
  const { now, hours, fields, minutes, fixed } = input;
  const hasSlot = Boolean(fields.date && fields.time);
  const count = Math.max(1, fields.technician_count ?? 1);
  const job = {
    job_title: fields.job_title,
    category: fields.category,
    required_skills: fields.required_skills,
    technician_names: fields.technician_names,
    technician_count: count,
    date: fields.date,
    time: fields.time,
    minutes,
  };
  return [
    "You schedule a work order for Workdeck. You can only read data through the tools and cannot save anything. A manager reviews your proposal before anything is saved.",
    `Today is ${formatFullDate(now)} (${todayString(now)}), and the time is ${formatTime(now)} in Ljubljana.`,
    `Working hours: ${formatWeekdays(hours.days) ?? "Mon–Fri"} ${hours.start}–${hours.end}.`,
    `The job: ${JSON.stringify(job)}`,
    "A technician is busy when any open order overlaps the slot, whether they accepted it or not.",
    fixed
      ? `The technician is fixed: ${fixed.name} (id ${fixed.id}). Always propose exactly this technician and no alternatives.`
      : `Propose ${count} technician${count === 1 ? "" : "s"}. Choose by a specialization that matches the required skills first, then free at the slot, then the fewest booked minutes that day. Prefer a named technician when one is given.`,
    "Steps:",
    hasSlot
      ? "1. In your first step call list_technicians and check_availability for the job's date and time together, with technician_ids empty to check everyone."
      : "1. In your first step call list_technicians.",
    hasSlot
      ? fixed
        ? "2. If the fixed technician is busy then, keep the job's date and time and call find_free_slots for that technician. Its first slot is the nearest free one: offer it as suggested_slot."
        : "2. Keep the job's date and time. If no suitable technician is free then, propose no technicians and call find_free_slots for the suitable technicians. Its first slot is the nearest free one: offer it as suggested_slot."
      : "2. The job has no fixed time: call find_free_slots for the suitable technicians, from the job's date or today, and use the earliest slot as the date and time. Leave suggested_slot null.",
    fixed
      ? "3. Finally call submit_proposal with this technician and an empty alternatives list. Use technician ids from the tools only. Give the technician a reason of one or two sentences."
      : "3. Finally call submit_proposal. Use technician ids from the tools only. Give each technician a reason of one or two sentences. Add up to 2 alternatives: other technicians who are free at the chosen time (see check_availability, or others_free_then in find_free_slots), best first by the same order. Leave alternatives empty only when nobody else is free then.",
  ].join("\n");
}

/**
 * Builds a proposal for one description (MGR-19). It reads through the
 * caller's client, so RLS limits it to the manager's company. It never writes.
 */
export async function draftWorkOrder(input: {
  supabase: Client;
  companyId: string;
  text: string;
  now: Date;
  /** The technician whose profile this is, who is kept (A-50). */
  technicianId?: string;
}): Promise<OrderProposal> {
  const { supabase, companyId, text, now } = input;
  const deadline = AbortSignal.timeout(TIMEOUT_MS);
  const ids = draftingModelIds();
  const today = todayString(now);
  const steps: AgentStep[] = [];

  const [technicians, hours] = await Promise.all([
    loadTechnicians(supabase, companyId),
    loadWorkHours(supabase, companyId),
  ]);
  const byId = new Map(technicians.map((technician) => [technician.id, technician]));
  const fixed = input.technicianId ? (byId.get(input.technicianId) ?? null) : null;

  // Step 1: the description as order fields. The next model replaces a retry.
  const extracted = await withModelFallback(
    { ids, signal: deadline, attemptMs: EXTRACT_ATTEMPT_MS, task: "extract" },
    async (model, abortSignal) => {
      const { output } = await generateText({
        model,
        abortSignal,
        maxRetries: 0,
        providerOptions: PROVIDER_OPTIONS,
        output: Output.object({ schema: extractedFieldsSchema }),
        instructions: extractInstructions(now),
        prompt: text,
      });
      return output;
    },
  );
  steps.push({ label: "Read the description", detail: describeFound(extracted) });
  const minutes = snapMinutes(extracted.minutes);
  // A time from the description is kept, so free slots are ranked by how near they are to it (A-51).
  const given = givenSlot(extracted, today);

  // Step 2: the agent, with tools that only read.
  const tools = {
    list_technicians: tool({
      description: "Lists the company's active technicians with their ids and specializations.",
      inputSchema: z.object({}),
      execute: async () => {
        steps.push({
          label: "Listed the technicians",
          detail:
            technicians.length === 0
              ? "The company has no active technicians."
              : `${technicians.length} active: ${technicians
                  .map((technician) =>
                    technician.specializations.length > 0
                      ? `${technician.name} (${technician.specializations.join(", ")})`
                      : technician.name,
                  )
                  .join("; ")}.`,
        });
        return { technicians };
      },
    }),

    check_availability: tool({
      description:
        "Checks whether technicians are free for a slot, and how many minutes each has booked that day. Busy means any open order overlaps the slot.",
      inputSchema: z.object({
        technician_ids: z.array(z.string()).describe("Ids from list_technicians. Empty checks every technician."),
        date: z.string().describe("yyyy-MM-dd"),
        time: z.string().describe("HH:mm"),
        minutes: z.number().int().describe("The appointment length in minutes."),
      }),
      execute: async ({ technician_ids, date, time, minutes: length }) => {
        const start = slotStart(date, time);
        if (!start || date < today) return { error: "Use a day from today on as yyyy-MM-dd and a time as HH:mm." };
        const span = snapMinutes(length);
        const requested = technician_ids.filter((id) => byId.has(id));
        const ids = requested.length > 0 ? requested : technicians.map((technician) => technician.id);
        const window = daysWindow([date])!;
        const busy = await loadBusy(supabase, companyId, window.from, window.to);
        const results = ids.map((id) => {
          const conflicts = conflictsAt(busy, id, start, span);
          return {
            technician_id: id,
            name: byId.get(id)!.name,
            specializations: byId.get(id)!.specializations,
            free: conflicts.length === 0,
            booked_minutes_that_day: bookedMinutes(busy, id, date),
            overlapping_orders: conflicts.map((row) => ({
              order_code: row.order_code,
              job_title: row.job_title,
              from: formatTime(row.start),
              to: formatTime(row.end),
              confirmation: row.confirmation,
            })),
          };
        });
        const freeCount = results.filter((result) => result.free).length;
        steps.push({
          label: "Checked availability",
          detail: `${formatDayLong(date)} at ${time} for ${formatDuration(span * 60)}: ${freeCount} of ${results.length} free.${
            results.some((result) => !result.free)
              ? ` Busy: ${results
                  .filter((result) => !result.free)
                  .map((result) => `${result.name} (${result.overlapping_orders.map((order) => order.order_code).join(", ")})`)
                  .join("; ")}.`
              : ""
          }`,
        });
        return { date, time, minutes: span, technicians: results };
      },
    }),

    find_free_slots: tool({
      description:
        "Finds one free start on each of the next 5 working days, within working hours, for the given technicians. When the job has a time, each start is the free one nearest to that time and the nearest slot comes first. Otherwise each is the earliest, earliest day first.",
      inputSchema: z.object({
        technician_ids: z.array(z.string()).describe("Ids from list_technicians. Empty searches every technician."),
        minutes: z.number().int().describe("The appointment length in minutes."),
        from_date: z
          .string()
          .nullable()
          .describe("The first day to search, yyyy-MM-dd. Null starts today. When the job has a time, the search starts on the job's day."),
        needed: z.number().int().nullable().describe("How many of them must be free together. Null means 1."),
      }),
      execute: async ({ technician_ids, minutes: length, from_date, needed }) => {
        const requested = technician_ids.filter((id) => byId.has(id));
        const ids = requested.length > 0 ? requested : technicians.map((technician) => technician.id);
        const fromDate = given
          ? given.date
          : from_date && dayStartIso(from_date) && from_date > today
            ? from_date
            : today;
        const span = snapMinutes(length);
        const window = daysWindow([fromDate, shiftDay(fromDate, MAX_SEARCH_DAYS)])!;
        const busy = await loadBusy(supabase, companyId, window.from, window.to);
        const slots = findFreeSlots({
          busy,
          technicianIds: ids,
          minutes: span,
          fromDate,
          now,
          hours,
          needed: needed ?? 1,
          near: given?.start,
        });
        // Everyone else free at each slot, so the agent can offer alternatives (A-55).
        const found = slots.map((slot) => {
          const start = slotStart(slot.date, slot.time)!;
          const describe = (technician: TechnicianInfo) => ({
            technician_id: technician.id,
            name: technician.name,
            specializations: technician.specializations,
            booked_minutes_that_day: bookedMinutes(busy, technician.id, slot.date),
          });
          return {
            date: slot.date,
            time: slot.time,
            free_technicians: slot.technicianIds.map((id) => describe(byId.get(id)!)),
            others_free_then: technicians
              .filter((technician) => !slot.technicianIds.includes(technician.id))
              .filter((technician) => conflictsAt(busy, technician.id, start, span).length === 0)
              .map(describe),
          };
        });
        const first = found[0];
        steps.push({
          label: "Searched for free slots",
          detail: first
            ? `${found.length} found. ${given ? `Nearest to ${given.time}` : "Earliest"}: ${formatDayLong(first.date)} at ${first.time} (${first.free_technicians
                .map((technician) => technician.name)
                .join(", ")}).${
                first.others_free_then.length > 0
                  ? ` Also free then: ${first.others_free_then.map((technician) => technician.name).join(", ")}.`
                  : ""
              }`
            : `No free ${formatDuration(span * 60)} slot in the next 5 working days.`,
        });
        return { slots: found };
      },
    }),

    submit_proposal: tool({
      description: "Submits the final proposal for the manager to review. Call it once, last.",
      inputSchema: submitProposalSchema,
    }),
  };

  // One model runs the whole agent call. When it fails part way, the next
  // model starts over, so the tool steps it logged are dropped.
  const agentStart = steps.length;
  const result = await withModelFallback(
    { ids, signal: deadline, attemptMs: AGENT_ATTEMPT_MS, task: "agent" },
    (model, abortSignal) => {
      steps.length = agentStart;
      return generateText({
        model,
        abortSignal,
        maxRetries: 0,
        providerOptions: PROVIDER_OPTIONS,
        tools,
        toolChoice: "required",
        stopWhen: [isStepCount(MAX_AGENT_STEPS), hasToolCall("submit_proposal")],
        instructions: agentInstructions({ now, hours, fields: extracted, minutes, fixed }),
        prompt: `The manager's description:\n${text}`,
      });
    },
  );

  const call = result.steps
    .flatMap((step) => step.toolCalls)
    .find((toolCall) => toolCall.toolName === "submit_proposal");
  const parsed = call ? submitProposalSchema.safeParse(call.input) : null;
  const submitted = parsed?.success ? parsed.data : NO_AGENT_ANSWER;
  steps.push(
    parsed?.success
      ? { label: "Proposed the order", detail: submitted.summary || "The agent gave no summary." }
      : { label: "Did not finish", detail: "The agent stopped before it proposed technicians." },
  );

  // Step 3: check the answer against fresh rows. With a given time, they also
  // cover the search for the nearest free slot.
  const window = daysWindow(
    [
      extracted.date,
      submitted.date,
      submitted.suggested_slot?.date,
      given ? shiftDay(given.date, MAX_SEARCH_DAYS) : null,
    ].filter((day): day is string => Boolean(day)),
  );
  const busy = window ? await loadBusy(supabase, companyId, window.from, window.to) : [];
  const { proposal, notes } = sanitizeProposal({
    text,
    extracted,
    submitted,
    technicians,
    busy,
    hours,
    fixedTechnicianId: fixed?.id ?? null,
    now,
  });
  steps.push({ label: "Checked the proposal in code", detail: checkSummary(proposal, notes) });

  return {
    ...proposal,
    summary:
      proposal.summary ||
      (proposal.technicians.length === 0
        ? "No technician could be proposed. You can assign one in Edit."
        : "The proposal is ready to check."),
    steps,
  };
}
