import { z } from "zod";
import { formatDateTime, zonedDateTimeToIso } from "../time";

/*
 * The Finish work dialog, where a manager enters a technician's work times
 * (MGR-11, A-83). The database checks the same rules again: invalid_time,
 * invalid_input for a missing start, and no_signature_reason_required.
 */

export const MAX_NO_SIGNATURE_REASON = 500;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const fields = z.object({
  startDate: z.string().optional(),
  startTime: z.string().optional(),
  finishDate: z.string().regex(DATE, { error: "Choose a date." }),
  finishTime: z.string().regex(TIME, { error: "Enter a finish time." }),
  noSignatureReason: z
    .string()
    .trim()
    .max(MAX_NO_SIGNATURE_REASON, { error: `Use at most ${MAX_NO_SIGNATURE_REASON} characters.` })
    .optional(),
});

/** A Ljubljana date and time as epoch milliseconds, or null when either is not valid. */
function instant(date: string | undefined, time: string | undefined): number | null {
  if (!date || !time || !DATE.test(date) || !TIME.test(time)) return null;
  try {
    return new Date(zonedDateTimeToIso(date, time)).getTime();
  } catch {
    return null;
  }
}

/**
 * The form rules. The dialog passes what it asks for: the start when the
 * technician never started, and the reason when this closes the last part.
 * It also passes the measured start of a technician who pressed Start, so a
 * finish before it shows on the field.
 * The server action passes nothing and leaves those checks to the database.
 */
export function finishOnBehalfSchema(
  required: { start: boolean; reason: boolean } = { start: false, reason: false },
  measuredStart: string | null = null,
) {
  return fields.superRefine((values, ctx) => {
    const hasStart = Boolean(values.startDate || values.startTime);
    if (required.start || hasStart) {
      if (!values.startDate || !DATE.test(values.startDate)) {
        ctx.addIssue({ code: "custom", path: ["startDate"], message: "Choose a date." });
      }
      if (!values.startTime || !TIME.test(values.startTime)) {
        ctx.addIssue({ code: "custom", path: ["startTime"], message: "Enter a start time." });
      }
    }

    if (required.reason && !values.noSignatureReason) {
      ctx.addIssue({ code: "custom", path: ["noSignatureReason"], message: "Enter a reason for no signature." });
    }

    const finish = instant(values.finishDate, values.finishTime);
    if (finish === null) return;
    if (finish > Date.now()) {
      ctx.addIssue({ code: "custom", path: ["finishTime"], message: "The finish can't be in the future." });
      return;
    }
    if (measuredStart) {
      // The measured start has seconds, so the earliest finish is the next whole minute.
      const earliest = Math.ceil(new Date(measuredStart).getTime() / 60_000) * 60_000;
      if (finish < earliest) {
        ctx.addIssue({
          code: "custom",
          path: ["finishTime"],
          message: `The finish can't be before the start. Enter ${formatDateTime(earliest)} or later.`,
        });
      }
      return;
    }
    const start = instant(values.startDate, values.startTime);
    if (start !== null && finish < start) {
      ctx.addIssue({ code: "custom", path: ["finishTime"], message: "The finish can't be before the start." });
    }
  });
}

/** What the form holds. */
export type FinishOnBehalfInput = z.input<ReturnType<typeof finishOnBehalfSchema>>;
/** What a valid form produces. */
export type FinishOnBehalfValues = z.output<ReturnType<typeof finishOnBehalfSchema>>;
