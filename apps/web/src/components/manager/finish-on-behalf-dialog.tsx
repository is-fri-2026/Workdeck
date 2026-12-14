"use client";

import { unstable_rethrow } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, TimerOff } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { finishWorkOnBehalf } from "@/app/(manager)/orders/actions";
import type { OrderTechnicianDetail } from "@/app/(manager)/orders/order-details";
import { DIALOG_SURFACE, FIELD_CONTROL, PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { DateTimeFields } from "@/lib/orders";
import {
  finishOnBehalfSchema,
  type FinishOnBehalfInput,
  type FinishOnBehalfValues,
} from "@/lib/schemas/finish-on-behalf";
import { formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";

const UNEXPECTED = "Something went wrong. Try again.";

type FinishOnBehalfDialogProps = {
  orderId: string;
  orderCode: string;
  technician: Pick<
    OrderTechnicianDetail,
    "id" | "name" | "confirmation" | "workState" | "startedAt" | "declineRequest"
  >;
  /** The planned slot, never later than now (finishTimeDefaults). */
  defaults: { start: DateTimeFields | null; finish: DateTimeFields };
  /** This finish closes the last open part and no signature exists. */
  needsReason: boolean;
};

function initialValues(defaults: FinishOnBehalfDialogProps["defaults"]): FinishOnBehalfInput {
  return {
    startDate: defaults.start?.date ?? "",
    startTime: defaults.start?.time ?? "",
    finishDate: defaults.finish.date,
    finishTime: defaults.finish.time,
    noSignatureReason: "",
  };
}

/**
 * Finish work for a technician who did not press Finish (MGR-11, AC-9, A-83).
 * Finishing is not destructive, so the confirm button uses the primary
 * treatment (Design.md 5.1).
 */
export function FinishOnBehalfDialog({ orderId, orderCode, technician, defaults, needsReason }: FinishOnBehalfDialogProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const needsStart = technician.workState === "not_started";

  const measuredStart = needsStart ? null : technician.startedAt;
  const schema = useMemo(
    () => finishOnBehalfSchema({ start: needsStart, reason: needsReason }, measuredStart),
    [needsStart, needsReason, measuredStart],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FinishOnBehalfInput, unknown, FinishOnBehalfValues>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(defaults),
  });

  function changeOpen(next: boolean) {
    if (isSubmitting) return;
    if (next) {
      reset(initialValues(defaults));
      setFormError(null);
    }
    setOpen(next);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await finishWorkOnBehalf({ orderId, technicianId: technician.id, ...values });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setOpen(false);
    } catch (error) {
      unstable_rethrow(error);
      setFormError(UNEXPECTED);
    }
  });

  const notes = [
    technician.workState === "on_break" ? "The open break ends at the finish time." : null,
    technician.confirmation === "pending"
      ? `${technician.name} has not accepted yet. Finishing marks them as accepted.`
      : null,
    technician.declineRequest ? "Their decline request will be rejected." : null,
  ].filter((note): note is string => note !== null);

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger render={<Button variant="outline" className="h-8 bg-card px-2.5" />}>
        <TimerOff data-icon="inline-start" />
        Finish work
      </DialogTrigger>
      <DialogContent className={cn(DIALOG_SURFACE, "gap-0 p-0 sm:max-w-lg")}>
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
            <DialogTitle className="text-lg font-semibold wrap-anywhere">Finish work for {technician.name}</DialogTitle>
            <DialogDescription>
              Enter the times {technician.name} worked on {orderCode}. They count in statistics and show as entered by
              manager.
            </DialogDescription>
          </DialogHeader>

          <div className="flex max-h-[60dvh] flex-col gap-5 overflow-y-auto px-6 py-5">
            {needsStart ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <InputField
                  id={`${id}-start-date`}
                  label="Start date"
                  type="date"
                  error={errors.startDate?.message}
                  {...register("startDate")}
                />
                <InputField
                  id={`${id}-start-time`}
                  label="Start time"
                  type="time"
                  step={60}
                  error={errors.startTime?.message}
                  {...register("startTime")}
                />
              </div>
            ) : (
              technician.startedAt && (
                <p className="text-sm text-muted-foreground tabular-nums">
                  Started {formatDateTime(technician.startedAt)}
                </p>
              )
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <InputField
                id={`${id}-finish-date`}
                label="Finish date"
                type="date"
                error={errors.finishDate?.message}
                {...register("finishDate")}
              />
              <InputField
                id={`${id}-finish-time`}
                label="Finish time"
                type="time"
                step={60}
                error={errors.finishTime?.message}
                {...register("finishTime")}
              />
            </div>

            {notes.length > 0 && (
              <ul className="flex flex-col gap-1 rounded-md bg-muted px-3 py-2 text-sm text-foreground">
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}

            {needsReason && (
              <Field data-invalid={errors.noSignatureReason ? true : undefined} className="gap-1.5">
                <FieldLabel htmlFor={`${id}-reason`}>Reason for no signature</FieldLabel>
                <Textarea
                  id={`${id}-reason`}
                  rows={3}
                  aria-invalid={errors.noSignatureReason ? true : undefined}
                  aria-describedby={[`${id}-reason-hint`, errors.noSignatureReason ? `${id}-reason-error` : null]
                    .filter(Boolean)
                    .join(" ")}
                  className="bg-card placeholder:text-subtle-foreground md:text-sm"
                  {...register("noSignatureReason")}
                />
                <p id={`${id}-reason-hint`} className="text-xs text-muted-foreground">
                  Nobody has recorded the client&apos;s signature. The order is completed with this reason.
                </p>
                {errors.noSignatureReason && (
                  <FieldError id={`${id}-reason-error`}>{errors.noSignatureReason.message}</FieldError>
                )}
              </Field>
            )}
          </div>

          <DialogFooter className="mx-0 mb-0 flex-col items-stretch gap-3 rounded-b-2xl px-6 py-4 sm:flex-col">
            {formError && (
              <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
                <CircleAlert />
                <AlertDescription>{formError}</AlertDescription>
              </Alert>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <DialogClose
                render={<Button type="button" variant="outline" className={SECONDARY_ACTION} />}
                disabled={isSubmitting}
              >
                Go back
              </DialogClose>
              <Button type="submit" className={PRIMARY_ACTION} disabled={isSubmitting}>
                {isSubmitting && <Spinner data-icon="inline-start" />}
                Finish work
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function InputField({
  id,
  label,
  error,
  ...input
}: React.ComponentProps<"input"> & { id: string; label: string; error?: string }) {
  return (
    <Field data-invalid={error ? true : undefined} className="gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(FIELD_CONTROL, "tabular-nums")}
        {...input}
      />
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}
