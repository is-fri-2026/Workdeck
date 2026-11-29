"use client";

import { unstable_rethrow } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Plus } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm, type Path } from "react-hook-form";
import { addManager } from "@/app/(admin)/admin/actions";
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
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { MAX_MANAGERS } from "@/lib/schemas/company";
import { PHONE_HINT } from "@/lib/schemas/fields";
import { addManagerSchema, type AddManagerValues } from "@/lib/schemas/manager";
import { cn } from "@/lib/utils";
import { CredentialsDialog, type ShownCredential } from "./credentials-dialog";
import { DIALOG_SURFACE, FIELD_CONTROL, PRIMARY_ACTION, SECONDARY_ACTION } from "./styles";

export type CompanyChoice = {
  id: string;
  name: string;
  code: string;
  activeManagers: number;
};

type AddManagerDialogProps = {
  /** The company is fixed on its details page. */
  companyId?: string;
  /** On the Managers page the administrator picks the company. */
  companies?: CompanyChoice[];
  disabled?: boolean;
  variant?: "primary" | "outline";
};

const UNEXPECTED = "Something went wrong. Try again.";

/** Add manager (ADM-3): a name, an email, and an optional phone. The password is generated. */
export function AddManagerDialog({ companyId, companies, disabled, variant = "primary" }: AddManagerDialogProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [credential, setCredential] = useState<ShownCredential | null>(null);
  const defaults: AddManagerValues = { company_id: companyId ?? "", full_name: "", email: "", phone: "" };

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddManagerValues>({
    resolver: zodResolver(addManagerSchema),
    defaultValues: defaults,
  });

  function changeOpen(next: boolean) {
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
      const result = await addManager(values);
      if (!result.ok) {
        if (result.field) {
          setError(result.field as Path<AddManagerValues>, { type: "server", message: result.error });
        }
        setFormError(result.error);
        return;
      }
      setOpen(false);
      setCredential(result.data);
    } catch (error) {
      // A redirect from the action, such as an ended session, must reach Next.js.
      unstable_rethrow(error);
      setFormError(UNEXPECTED);
    }
  });

  const companyOptions = (companies ?? []).map((company) => {
    const full = company.activeManagers >= MAX_MANAGERS;
    return {
      value: company.id,
      label: `${company.name} · ${company.code}${full ? ` (${MAX_MANAGERS} managers)` : ""}`,
      disabled: full,
    };
  });

  return (
    <>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger
          disabled={disabled}
          render={
            <Button
              variant={variant === "primary" ? "default" : "outline"}
              className={variant === "primary" ? PRIMARY_ACTION : SECONDARY_ACTION}
            />
          }
        >
          <Plus data-icon="inline-start" />
          Add manager
        </DialogTrigger>
        <DialogContent className={cn(DIALOG_SURFACE, "gap-0 p-0 sm:max-w-lg")}>
          <form onSubmit={onSubmit} noValidate>
            <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
              <DialogTitle className="text-lg font-semibold">Add manager</DialogTitle>
              <DialogDescription>
                Workdeck generates a temporary password, shown once after you save. The manager
                changes it at the first sign-in.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-5 px-6 py-5">
              {!companyId && (
                <Controller
                  control={control}
                  name="company_id"
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.error ? true : undefined} className="gap-1.5">
                      <FieldLabel htmlFor={`${id}-company`}>Company</FieldLabel>
                      <Select
                        items={companyOptions}
                        value={field.value || null}
                        onValueChange={(value) => field.onChange(typeof value === "string" ? value : "")}
                      >
                        <SelectTrigger
                          id={`${id}-company`}
                          className={cn(FIELD_CONTROL, "w-full")}
                          aria-invalid={fieldState.error ? true : undefined}
                        >
                          <SelectValue placeholder="Choose a company" />
                        </SelectTrigger>
                        <SelectContent>
                          {companyOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FieldDescription className="text-xs">
                        A company can have at most {MAX_MANAGERS} active managers.
                      </FieldDescription>
                      <FieldError errors={[fieldState.error]} />
                    </Field>
                  )}
                />
              )}

              <ManagerField
                id={`${id}-name`}
                label="Full name"
                error={errors.full_name?.message}
                autoComplete="off"
                {...register("full_name")}
              />
              <ManagerField
                id={`${id}-email`}
                label="Email"
                type="email"
                error={errors.email?.message}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                {...register("email")}
              />
              <ManagerField
                id={`${id}-phone`}
                label="Phone"
                optional
                type="tel"
                placeholder="+38640123456"
                hint={PHONE_HINT}
                error={errors.phone?.message}
                autoComplete="off"
                {...register("phone")}
              />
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
                  Add manager
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CredentialsDialog
        credentials={credential ? [credential] : null}
        title="Manager added"
        description={credential ? `Share these sign-in details with ${credential.full_name}.` : ""}
        onClose={() => setCredential(null)}
      />
    </>
  );
}

function ManagerField({
  id,
  label,
  error,
  hint,
  optional,
  ...input
}: React.ComponentProps<"input"> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
}) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <Field data-invalid={error ? true : undefined} className="gap-1.5">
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
      {error && (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      )}
    </Field>
  );
}
