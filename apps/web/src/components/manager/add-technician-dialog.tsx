"use client";

import { unstable_rethrow } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, Plus } from "lucide-react";
import { useId, useState } from "react";
import { Controller, useForm, type Path } from "react-hook-form";
import { addTechnician } from "@/app/(manager)/team/actions";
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
import { CredentialsDialog, type ShownCredential } from "@/components/admin/credentials-dialog";
import { DIALOG_SURFACE, FIELD_CONTROL, PRIMARY_ACTION, SECONDARY_ACTION } from "@/components/admin/styles";
import { PHONE_HINT } from "@/lib/schemas/fields";
import {
  addTechnicianSchema,
  EMPTY_TECHNICIAN,
  type AddTechnicianValues,
} from "@/lib/schemas/technician";
import { cn } from "@/lib/utils";
import { SpecializationsInput } from "./specializations-input";

const UNEXPECTED = "Something went wrong. Try again.";

export function AddTechnicianDialog() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [credential, setCredential] = useState<ShownCredential | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddTechnicianValues>({
    resolver: zodResolver(addTechnicianSchema),
    defaultValues: EMPTY_TECHNICIAN,
  });

  function changeOpen(next: boolean) {
    if (isSubmitting) return;
    if (next) {
      reset(EMPTY_TECHNICIAN);
      setFormError(null);
    }
    setOpen(next);
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await addTechnician(values);
      if (!result.ok) {
        if (result.field) {
          setError(result.field as Path<AddTechnicianValues>, { type: "server", message: result.error });
        }
        setFormError(result.error);
        return;
      }
      setOpen(false);
      setCredential(result.data);
    } catch (error) {
      unstable_rethrow(error);
      setFormError(UNEXPECTED);
    }
  });

  return (
    <>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogTrigger
          render={<Button className={PRIMARY_ACTION} />}
        >
          <Plus data-icon="inline-start" />
          Add technician
        </DialogTrigger>
        <DialogContent className={cn(DIALOG_SURFACE, "gap-0 p-0 sm:max-w-lg")}>
          <form onSubmit={onSubmit} noValidate>
            <DialogHeader className="border-b border-border px-6 pt-6 pb-4">
              <DialogTitle className="text-lg font-semibold">Add technician</DialogTitle>
              <DialogDescription>
                Workdeck generates a temporary password, shown once after you save.
                The technician changes it at the first sign-in.
              </DialogDescription>
            </DialogHeader>

            <div className="flex max-h-[60dvh] flex-col gap-5 overflow-y-auto px-6 py-5">
              <TechnicianField
                id={`${id}-name`}
                label="Full name"
                error={errors.full_name?.message}
                autoComplete="off"
                {...register("full_name")}
              />
              <TechnicianField
                id={`${id}-email`}
                label="Email"
                type="email"
                error={errors.email?.message}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                {...register("email")}
              />
              <TechnicianField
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

              <Controller
                control={control}
                name="specializations"
                render={({ field, fieldState }) => (
                  <SpecializationsInput
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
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
                  Add technician
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CredentialsDialog
        credentials={credential ? [credential] : null}
        title="Technician added"
        description={credential ? `Share these sign-in details with ${credential.full_name}.` : ""}
        accountNoun="technician"
        onClose={() => setCredential(null)}
      />
    </>
  );
}

function TechnicianField({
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
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      )}
    </Field>
  );
}
