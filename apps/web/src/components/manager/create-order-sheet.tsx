"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { unstable_rethrow } from "next/navigation";
import { CircleAlert, CircleCheck, ClipboardPlus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { createWorkOrder, type CreatedOrder } from "@/app/(manager)/orders/actions";
import { FIELD_CONTROL, PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  DURATION_OPTIONS,
  ORDER_CATEGORIES,
  ORDER_CATEGORY_LABELS,
  ORDER_PRIORITIES,
  ORDER_PRIORITY_LABELS,
} from "@/lib/labels";
import { emptyOrderForm, orderFormSchema, type OrderFormInput, type OrderFormValues } from "@/lib/schemas/work-order";
import { cn } from "@/lib/utils";
import { ChecklistInput } from "./checklist-input";
import { ScheduleConflictAlert } from "./schedule-conflict-alert";
import { TechnicianPicker, type PickerTechnician } from "./technician-picker";

const UNEXPECTED = "Something went wrong. Try again.";

const PRIORITY_ITEMS = ORDER_PRIORITIES.map((value) => ({ value, label: ORDER_PRIORITY_LABELS[value] }));
const CATEGORY_ITEMS = ORDER_CATEGORIES.map((value) => ({ value, label: ORDER_CATEGORY_LABELS[value] }));
const DURATION_ITEMS = DURATION_OPTIONS.map((option) => ({ value: String(option.value), label: option.label }));

type CreateOrderSheetProps = {
  /** The technician whose profile this is. Preselected on the form. */
  technicianId: string;
  /** Every active technician of the company, for the picker. */
  technicians: PickerTechnician[];
  /** Today as "yyyy-MM-dd" in Ljubljana, the default date. */
  today: string;
};

/** Assign work order: the Create work order form in a right-side sheet (P-7, P-8, decision 14). */
export function CreateOrderSheet({ technicianId, technicians, today }: CreateOrderSheetProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedOrder | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OrderFormInput, unknown, OrderFormValues>({
    resolver: zodResolver(orderFormSchema),
    defaultValues: emptyOrderForm(technicianId, today),
  });

  const [date, time, minutes, technicianIds] = useWatch({
    control,
    name: ["date", "time", "minutes", "technician_ids"],
  });

  function startFresh() {
    reset(emptyOrderForm(technicianId, today));
    setFormError(null);
    setCreated(null);
  }

  function changeOpen(next: boolean) {
    if (isSubmitting) return;
    if (next) startFresh();
    setOpen(next);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await createWorkOrder(values);
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setCreated(result.data);
    } catch (error) {
      unstable_rethrow(error);
      setFormError(UNEXPECTED);
    }
  });

  return (
    <Sheet open={open} onOpenChange={changeOpen}>
      <SheetTrigger render={<Button className={PRIMARY_ACTION} />}>
        <ClipboardPlus data-icon="inline-start" />
        Assign work order
      </SheetTrigger>
      <SheetContent className="w-full gap-0 p-0 data-[side=right]:sm:max-w-xl">
        {created ? (
          <CreatedState
            order={created}
            onCreateAnother={startFresh}
          />
        ) : (
          <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <SheetHeader className="border-b border-border px-6 pt-6 pb-4">
              <SheetTitle className="text-lg font-semibold">Assign work order</SheetTitle>
              <SheetDescription>
                Fill in the job and the appointment. The technicians get a notification and confirm it.
              </SheetDescription>
            </SheetHeader>

            <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
              <FormSection title="Job">
                <TextField id={`${id}-title`} label="Job title" error={errors.job_title?.message} {...register("job_title")} />
                <Field data-invalid={errors.description ? true : undefined} className="gap-1.5">
                  <FieldLabel htmlFor={`${id}-description`}>
                    Description <span className="font-normal text-muted-foreground">(optional)</span>
                  </FieldLabel>
                  <Textarea
                    id={`${id}-description`}
                    rows={3}
                    aria-invalid={errors.description ? true : undefined}
                    className="bg-card placeholder:text-subtle-foreground md:text-sm"
                    {...register("description")}
                  />
                  {errors.description && <FieldError>{errors.description.message}</FieldError>}
                </Field>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Controller
                    control={control}
                    name="priority"
                    render={({ field, fieldState }) => (
                      <SelectField
                        id={`${id}-priority`}
                        label="Priority"
                        items={PRIORITY_ITEMS}
                        value={field.value}
                        error={fieldState.error?.message}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="category"
                    render={({ field, fieldState }) => (
                      <SelectField
                        id={`${id}-category`}
                        label="Category"
                        placeholder="Choose a category"
                        items={CATEGORY_ITEMS}
                        value={field.value}
                        error={fieldState.error?.message}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </div>
              </FormSection>

              <FormSection title="Client">
                <TextField id={`${id}-client`} label="Client name" error={errors.client_name?.message} {...register("client_name")} />
                <TextField id={`${id}-address`} label="Address" error={errors.client_address?.message} {...register("client_address")} />
                <TextField
                  id={`${id}-contact`}
                  label="Contact number"
                  type="tel"
                  hint="The number the technician calls on site."
                  error={errors.contact_number?.message}
                  {...register("contact_number")}
                />
              </FormSection>

              <FormSection title="Appointment">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <TextField
                    id={`${id}-date`}
                    label="Date"
                    type="date"
                    className="tabular-nums"
                    error={errors.date?.message}
                    {...register("date")}
                  />
                  <TextField
                    id={`${id}-time`}
                    label="Start time"
                    type="time"
                    step={60}
                    className="tabular-nums"
                    error={errors.time?.message}
                    {...register("time")}
                  />
                  <Controller
                    control={control}
                    name="minutes"
                    render={({ field, fieldState }) => (
                      <SelectField
                        id={`${id}-minutes`}
                        label="Duration"
                        items={DURATION_ITEMS}
                        value={String(field.value)}
                        error={fieldState.error?.message}
                        onChange={(value) => field.onChange(Number(value))}
                      />
                    )}
                  />
                </div>
                <ScheduleConflictAlert
                  technicians={technicians}
                  technicianIds={technicianIds}
                  date={date}
                  time={time}
                  minutes={minutes}
                />
              </FormSection>

              <FormSection title="Technicians">
                <Field className="gap-1.5">
                  <FieldLabel htmlFor={`${id}-technicians`}>
                    Assigned technicians <span className="font-normal text-muted-foreground">(optional)</span>
                  </FieldLabel>
                  <Controller
                    control={control}
                    name="technician_ids"
                    render={({ field }) => (
                      <TechnicianPicker
                        id={`${id}-technicians`}
                        technicians={technicians}
                        value={field.value}
                        onChange={field.onChange}
                        describedBy={`${id}-technicians-hint`}
                      />
                    )}
                  />
                  <p id={`${id}-technicians-hint`} className="text-xs text-muted-foreground">
                    Without a technician the order stays new until one is assigned.
                  </p>
                </Field>
              </FormSection>

              <FormSection title="Checklist">
                <Controller
                  control={control}
                  name="checklist"
                  render={({ field, fieldState }) => (
                    <div className="flex flex-col gap-1.5">
                      <ChecklistInput value={field.value} onChange={field.onChange} />
                      {fieldState.error && <FieldError>{fieldState.error.message}</FieldError>}
                      {errors.checklist?.map?.((item, index) =>
                        item?.message ? (
                          <FieldError key={index}>
                            Item {index + 1}: {item.message}
                          </FieldError>
                        ) : null,
                      )}
                    </div>
                  )}
                />
              </FormSection>
            </div>

            <div className="flex flex-col gap-3 border-t border-border bg-muted/40 px-6 py-4">
              {formError && (
                <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
                  <CircleAlert />
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <SheetClose
                  render={<Button type="button" variant="outline" className={SECONDARY_ACTION} />}
                  disabled={isSubmitting}
                >
                  Cancel
                </SheetClose>
                <Button type="submit" className={PRIMARY_ACTION} disabled={isSubmitting}>
                  {isSubmitting && <Spinner data-icon="inline-start" />}
                  Create order
                </Button>
              </div>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}

function CreatedState({ order, onCreateAnother }: { order: CreatedOrder; onCreateAnother: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
      <SheetHeader className="px-6 pt-6 pb-4">
        <SheetTitle className="sr-only">Work order created</SheetTitle>
        <SheetDescription className="sr-only">The work order was created.</SheetDescription>
      </SheetHeader>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center" role="status">
        <span className="flex size-14 items-center justify-center rounded-full bg-status-completed text-status-completed-foreground">
          <CircleCheck className="size-8" aria-hidden="true" />
        </span>
        <div className="max-w-sm">
          <p className="text-xl font-semibold text-foreground tabular-nums">{order.code} created</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {order.technicianCount === 0
              ? "No technician is assigned, so the order is new and does not appear on this profile."
              : order.technicianCount === 1
                ? "The technician was notified and needs to confirm the order."
                : `The ${order.technicianCount} technicians were notified and need to confirm the order.`}
          </p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-border bg-muted/40 px-6 py-4 sm:flex-row sm:justify-end">
        <SheetClose render={<Button type="button" variant="outline" className={SECONDARY_ACTION} />}>
          Close
        </SheetClose>
        <Button type="button" className={PRIMARY_ACTION} onClick={onCreateAnother}>
          Create another
        </Button>
      </div>
    </div>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="mb-3 text-[15px] font-semibold text-foreground">{title}</legend>
      {children}
    </fieldset>
  );
}

function TextField({
  id,
  label,
  error,
  hint,
  className,
  ...input
}: React.ComponentProps<"input"> & { id: string; label: string; error?: string; hint?: string }) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ");
  return (
    <Field data-invalid={error ? true : undefined} className="gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(FIELD_CONTROL, "placeholder:text-subtle-foreground", className)}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

function SelectField({
  id,
  label,
  items,
  value,
  placeholder,
  error,
  onChange,
}: {
  id: string;
  label: string;
  items: { value: string; label: string }[];
  value: string;
  placeholder?: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field data-invalid={error ? true : undefined} className="gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={items}
        value={value || null}
        onValueChange={(next) => {
          if (typeof next === "string") onChange(next);
        }}
      >
        <SelectTrigger id={id} aria-invalid={error ? true : undefined} className={cn(FIELD_CONTROL, "w-full")}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
