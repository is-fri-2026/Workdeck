"use client";

import { CircleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { FIELD_CONTROL, PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SheetClose, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  DURATION_OPTIONS,
  ORDER_CATEGORIES,
  ORDER_CATEGORY_LABELS,
  ORDER_PRIORITIES,
  ORDER_PRIORITY_LABELS,
} from "@/lib/labels";
import type { OrderFormInput, OrderFormValues } from "@/lib/schemas/work-order";
import { cn } from "@/lib/utils";
import { ChecklistInput } from "./checklist-input";
import { ScheduleConflictAlert } from "./schedule-conflict-alert";
import { TechnicianPicker, type PickerTechnician } from "./technician-picker";

/*
 * The fields of the work order form, shared by Create and Edit (MGR-4, MGR-8),
 * and the frame around them in a right-side sheet.
 */

export type OrderForm = UseFormReturn<OrderFormInput, unknown, OrderFormValues>;

const PRIORITY_ITEMS = ORDER_PRIORITIES.map((value) => ({ value, label: ORDER_PRIORITY_LABELS[value] }));
const CATEGORY_ITEMS = ORDER_CATEGORIES.map((value) => ({ value, label: ORDER_CATEGORY_LABELS[value] }));
const DURATION_ITEMS = DURATION_OPTIONS.map((option) => ({ value: String(option.value), label: option.label }));

export const TECHNICIANS_LOCKED_TEXT = "Technicians can't be changed once work has started.";

type OrderFormFieldsProps = {
  form: OrderForm;
  technicians: PickerTechnician[];
  /** The order being edited. It is left out of the overlap warning. */
  excludeOrderId?: string;
  /** The technicians cannot change, such as on an order in progress (A-7). */
  techniciansLocked?: boolean;
};

export function OrderFormFields({ form, technicians, excludeOrderId, techniciansLocked }: OrderFormFieldsProps) {
  const id = useId();
  const {
    register,
    control,
    formState: { errors },
  } = form;

  const [date, time, minutes, technicianIds] = useWatch({
    control,
    name: ["date", "time", "minutes", "technician_ids"],
  });

  return (
    <>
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
          excludeOrderId={excludeOrderId}
        />
      </FormSection>

      <FormSection title="Technicians">
        <Field className="gap-1.5">
          <FieldLabel htmlFor={`${id}-technicians`}>
            Assigned technicians{" "}
            {!techniciansLocked && <span className="font-normal text-muted-foreground">(optional)</span>}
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
                disabled={techniciansLocked}
                describedBy={`${id}-technicians-hint`}
              />
            )}
          />
          <p id={`${id}-technicians-hint`} className="text-xs text-muted-foreground">
            {techniciansLocked
              ? TECHNICIANS_LOCKED_TEXT
              : "Without a technician the order stays new until one is assigned."}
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
                item?.label?.message ? (
                  <FieldError key={index}>
                    Item {index + 1}: {item.label.message}
                  </FieldError>
                ) : null,
              )}
            </div>
          )}
        />
      </FormSection>
    </>
  );
}

type OrderFormFrameProps = {
  title: string;
  description: string;
  submitLabel: string;
  formError: string | null;
  isSubmitting: boolean;
  onSubmit: () => void;
  children: ReactNode;
  /** A badge beside the title, such as AI Powered. */
  titleBadge?: ReactNode;
  /** Content under the description, such as the Workdeck AI Agent entry point (A-47). */
  headerExtra?: ReactNode;
};

/** Header, scrolling body and footer with Cancel and the submit button. */
export function OrderFormFrame({
  title,
  description,
  submitLabel,
  formError,
  isSubmitting,
  onSubmit,
  children,
  titleBadge,
  headerExtra,
}: OrderFormFrameProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <SheetHeader className="border-b border-border px-6 pt-6 pb-4">
        {titleBadge ? (
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
            {titleBadge}
          </div>
        ) : (
          <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
        )}
        <SheetDescription>{description}</SheetDescription>
        {headerExtra && <div className="mt-3">{headerExtra}</div>}
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">{children}</div>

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
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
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
