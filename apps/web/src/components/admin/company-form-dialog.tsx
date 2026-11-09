"use client";

import { unstable_rethrow } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Pencil, Plus, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  type FieldError as FormFieldError,
  type Path,
  type UseFormRegisterReturn,
} from "react-hook-form";
import { createCompany, updateCompany } from "@/app/(admin)/admin/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { WEEKDAY_LABELS, WEEKDAYS } from "@/lib/labels";
import {
  EMPTY_COMPANY,
  MAX_MANAGERS,
  createCompanySchema,
  type CompanyValues,
  type CreateCompanyValues,
} from "@/lib/schemas/company";
import { PHONE_HINT } from "@/lib/schemas/fields";
import { EMPTY_MANAGER } from "@/lib/schemas/manager";
import { cn } from "@/lib/utils";
import { CountryCombobox } from "./country-combobox";
import { CredentialsDialog, type ShownCredential } from "./credentials-dialog";
import { DIALOG_SURFACE, FIELD_CONTROL, PRIMARY_ACTION, SECONDARY_ACTION } from "./styles";

type CompanyFormDialogProps =
  | { mode: "create" }
  | {
      mode: "edit";
      companyId: string;
      initialValues: CompanyValues;
      /** "row" is the compact button in the company list. */
      trigger?: "page" | "row";
    };

const UNEXPECTED = "Something went wrong. Try again.";

/**
 * Add company (with 0 to 3 managers) and Edit company share this dialog
 * (AD-4 to AD-9). The form validates before anything is sent.
 */
export function CompanyFormDialog(props: CompanyFormDialogProps) {
  const id = useId();
  const isEdit = props.mode === "edit";
  const compactTrigger = props.mode === "edit" && props.trigger === "row";
  const defaults: CreateCompanyValues = isEdit
    ? { ...props.initialValues, managers: [] }
    : { ...EMPTY_COMPANY, managers: [] };

  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ title: string; credentials: ShownCredential[] } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateCompanyValues>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: defaults,
  });
  const managers = useFieldArray({ control, name: "managers" });
  const atManagerLimit = managers.fields.length >= MAX_MANAGERS;

  function changeOpen(next: boolean) {
    // A save in progress finishes before the dialog can close.
    if (isSubmitting) return;
    if (next) {
      reset(defaults);
      setFormError(null);
    }
    setOpen(next);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      if (props.mode === "edit") {
        const result = await updateCompany(props.companyId, values);
        if (!result.ok) {
          setFormError(result.error);
          return;
        }
        setOpen(false);
        return;
      }

      const result = await createCompany(values);
      if (!result.ok) {
        if (result.field) {
          setError(result.field as Path<CreateCompanyValues>, { type: "server", message: result.error });
        }
        setFormError(result.error);
        return;
      }
      setOpen(false);
      reset(defaults);
      if (result.data.credentials.length > 0) {
        const code = result.data.companyCode ? `${result.data.companyCode} · ` : "";
        setCreated({ title: `${code}${values.name.trim()}`, credentials: result.data.credentials });
      }
    } catch (error) {
      // A redirect from the action, such as an ended session, must reach Next.js.
      unstable_rethrow(error);
      setFormError(UNEXPECTED);
    }
  });

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger
          render={
            <Button
              variant={isEdit ? "outline" : "default"}
              className={isEdit ? (compactTrigger ? "h-8 bg-card px-2.5" : SECONDARY_ACTION) : PRIMARY_ACTION}
            />
          }
        >
          {isEdit ? <Pencil data-icon="inline-start" /> : <Plus data-icon="inline-start" />}
          {isEdit ? (compactTrigger ? "Edit" : "Edit company") : "Add company"}
        </DialogTrigger>
        <DialogContent
          className={cn(
            DIALOG_SURFACE,
            "flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl",
          )}
        >
          <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
            <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
              <DialogTitle className="text-lg font-semibold">
                {isEdit ? "Edit company" : "Add company"}
              </DialogTitle>
              <DialogDescription>
                {isEdit
                  ? "Change the company's details. Only the fields you change are saved."
                  : "Enter the company's details. Managers can be added now or later."}
              </DialogDescription>
            </DialogHeader>

            <div className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto px-6 py-5">
              <Section title="Company details">
                <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                  <TextField
                    id={fieldId("name")}
                    label="Company name"
                    error={errors.name}
                    className="sm:col-span-2"
                    autoComplete="organization"
                    {...register("name")}
                  />
                  <TextField
                    id={fieldId("industry")}
                    label="Industry"
                    placeholder="For example, HVAC service"
                    error={errors.industry}
                    {...register("industry")}
                  />
                  <Controller
                    control={control}
                    name="country_code"
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.error ? true : undefined}>
                        <FieldLabel htmlFor={fieldId("country")}>Country</FieldLabel>
                        <CountryCombobox
                          id={fieldId("country")}
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          invalid={Boolean(fieldState.error)}
                          describedBy={fieldState.error ? `${fieldId("country")}-error` : undefined}
                        />
                        <FieldError id={`${fieldId("country")}-error`} errors={[fieldState.error]} />
                      </Field>
                    )}
                  />
                  <TextField
                    id={fieldId("city")}
                    label="City"
                    error={errors.city}
                    autoComplete="address-level2"
                    {...register("city")}
                  />
                  <TextField
                    id={fieldId("address")}
                    label="Address"
                    error={errors.address}
                    autoComplete="street-address"
                    {...register("address")}
                  />
                  <TextField
                    id={fieldId("phone")}
                    label="Phone"
                    type="tel"
                    placeholder="+38640123456"
                    hint={PHONE_HINT}
                    error={errors.phone}
                    autoComplete="tel"
                    {...register("phone")}
                  />
                  <TextField
                    id={fieldId("email")}
                    label="Email"
                    type="email"
                    placeholder="office@company.com"
                    error={errors.email}
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    {...register("email")}
                  />
                </div>
              </Section>

              <Section
                title="Working schedule"
                description="Optional. For information only: it does not affect scheduling."
              >
                <Controller
                  control={control}
                  name="working_days"
                  render={({ field }) => (
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium text-foreground">Working days</legend>
                      <div className="flex flex-wrap gap-2">
                        {WEEKDAYS.map((day) => {
                          const checked = field.value.includes(day);
                          return (
                            <label
                              key={day}
                              className={cn(
                                "flex h-10 min-w-[4.5rem] cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors duration-150 select-none",
                                checked
                                  ? "border-primary/40 bg-brand-tint text-foreground"
                                  : "border-input bg-card text-muted-foreground hover:bg-muted",
                              )}
                            >
                              <Checkbox
                                checked={checked}
                                aria-label={WEEKDAY_LABELS[day].long}
                                onCheckedChange={(next) =>
                                  field.onChange(
                                    next
                                      ? [...field.value, day].sort((a, b) => a - b)
                                      : field.value.filter((value) => value !== day),
                                  )
                                }
                              />
                              <span aria-hidden="true">{WEEKDAY_LABELS[day].short}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  )}
                />
                <fieldset className="mt-5">
                  <legend className="text-sm font-medium text-foreground">Working hours</legend>
                  <p id={`${id}-hours-hint`} className="mt-0.5 mb-2 text-xs text-muted-foreground">
                    The same hours for every selected day, in 24-hour time.
                  </p>
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                    <TimeField
                      id={fieldId("start")}
                      label="Start"
                      hintId={`${id}-hours-hint`}
                      error={errors.work_start}
                      {...register("work_start")}
                    />
                    <span aria-hidden="true" className="mt-8 text-muted-foreground">
                      –
                    </span>
                    <TimeField
                      id={fieldId("end")}
                      label="End"
                      hintId={`${id}-hours-hint`}
                      error={errors.work_end}
                      {...register("work_end")}
                    />
                  </div>
                </fieldset>
              </Section>

              {!isEdit && (
                <Section
                  title="Managers"
                  aside={
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {managers.fields.length} of {MAX_MANAGERS}
                    </span>
                  }
                  description="Optional. Each manager gets a generated temporary password, shown once after you save."
                >
                  <div className="flex flex-col gap-3">
                    {managers.fields.map((manager, index) => (
                      <div key={manager.id} className="rounded-xl border border-border bg-muted/40 p-4">
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-foreground">Manager {index + 1}</p>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 text-muted-foreground"
                            onClick={() => managers.remove(index)}
                            aria-label={`Remove manager ${index + 1}`}
                          >
                            <X data-icon="inline-start" />
                            Remove
                          </Button>
                        </div>
                        <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                          <TextField
                            id={fieldId(`manager-${index}-name`)}
                            label="Full name"
                            error={errors.managers?.[index]?.full_name}
                            className="sm:col-span-2"
                            autoComplete="off"
                            {...register(`managers.${index}.full_name`)}
                          />
                          <TextField
                            id={fieldId(`manager-${index}-email`)}
                            label="Email"
                            type="email"
                            error={errors.managers?.[index]?.email}
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            {...register(`managers.${index}.email`)}
                          />
                          <TextField
                            id={fieldId(`manager-${index}-phone`)}
                            label="Phone"
                            optional
                            type="tel"
                            placeholder="+38640123456"
                            error={errors.managers?.[index]?.phone}
                            autoComplete="off"
                            {...register(`managers.${index}.phone`)}
                          />
                        </div>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        className={SECONDARY_ACTION}
                        disabled={atManagerLimit}
                        onClick={() =>
                          managers.append(
                            { ...EMPTY_MANAGER },
                            { focusName: `managers.${managers.fields.length}.full_name` },
                          )
                        }
                      >
                        <Plus data-icon="inline-start" />
                        Add manager
                      </Button>
                      {atManagerLimit && (
                        <p className="text-sm text-muted-foreground">
                          A company can have at most {MAX_MANAGERS} managers.
                        </p>
                      )}
                    </div>
                  </div>
                </Section>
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
                  Cancel
                </DialogClose>
                <Button type="submit" className={PRIMARY_ACTION} disabled={isSubmitting}>
                  {isSubmitting && <Spinner data-icon="inline-start" />}
                  {isEdit ? "Save changes" : "Create company"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CredentialsDialog
        credentials={created?.credentials ?? null}
        title="Company created"
        description={
          created
            ? `${created.title} is ready. Share these sign-in details with its managers.`
            : ""
        }
        onClose={() => setCreated(null)}
      />
    </>
  );
}

function Section({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="mb-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
          {aside}
        </div>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

type TextFieldProps = UseFormRegisterReturn & {
  id: string;
  label: string;
  error?: FormFieldError;
  hint?: string;
  optional?: boolean;
  className?: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  autoCapitalize?: string;
  spellCheck?: boolean;
};

function TextField({ id, label, error, hint, optional, className, ...input }: TextFieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <Field data-invalid={error ? true : undefined} className={cn("gap-1.5", className)}>
      <FieldLabel htmlFor={id}>
        {label}
        {optional && " "}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </FieldLabel>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(FIELD_CONTROL, "placeholder:text-subtle-foreground")}
        {...input}
      />
      {hint && (
        <FieldDescription id={`${id}-hint`} className="text-xs">
          {hint}
        </FieldDescription>
      )}
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}

function TimeField({
  id,
  label,
  hintId,
  error,
  ...input
}: UseFormRegisterReturn & { id: string; label: string; hintId: string; error?: FormFieldError }) {
  return (
    <Field data-invalid={error ? true : undefined} className="w-40 gap-1.5">
      <FieldLabel htmlFor={id} className="text-muted-foreground">
        {label}
      </FieldLabel>
      {/* A text field, because a native time field follows the device's 12- or 24-hour setting. */}
      <Input
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="08:00"
        maxLength={5}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${hintId} ${id}-error` : hintId}
        className={cn(FIELD_CONTROL, "tabular-nums placeholder:text-subtle-foreground")}
        {...input}
      />
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
