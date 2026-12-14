"use client";

import { unstable_rethrow } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, CircleAlert, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { useState } from "react";
import { useForm, type FieldError as FormFieldError, type UseFormRegisterReturn } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { changePassword } from "./actions";
import { changePasswordSchema, type ChangePasswordValues } from "./schema";

// The same field styling as the sign-in form.
const FIELD_CONTROL = "h-11 bg-card";
const FIELD_INPUT = "text-[15px] md:text-[15px] placeholder:text-subtle-foreground";
const FIELD_ICON = "pl-3.5 [&>svg]:size-4.5";

export function ChangePasswordForm({ className }: { className?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  // handleSubmit validates first, so an invalid form never reaches the server.
  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      const result = await changePassword(values);
      // On success the action redirects, so a result here is always an error.
      if (result?.error) setMessage(result.error);
    } catch (error) {
      // The success redirect, or one from requirePasswordChange(), must reach Next.js.
      unstable_rethrow(error);
      setMessage("Something went wrong. Try again.");
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className={cn("flex flex-col gap-6", className)}>
      {message && (
        <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
          <CircleAlert />
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <FieldGroup className="gap-6">
        <PasswordField
          id="new-password"
          label="New password"
          hint="At least 8 characters."
          autoComplete="new-password"
          shown={showPasswords}
          onToggle={() => setShowPasswords((shown) => !shown)}
          error={errors.password}
          {...register("password")}
        />
        <PasswordField
          id="confirm-password"
          label="Confirm new password"
          autoComplete="new-password"
          shown={showPasswords}
          error={errors.confirm}
          {...register("confirm")}
        />
      </FieldGroup>

      <Button
        type="submit"
        disabled={isSubmitting}
        className="h-12 w-full text-[15px] font-semibold hover:bg-brand-hover"
      >
        {isSubmitting && <Spinner data-icon="inline-start" />}
        Save new password
        {!isSubmitting && <ArrowRight data-icon="inline-end" className="size-4.5" />}
      </Button>
    </form>
  );
}

export type PasswordFieldProps = UseFormRegisterReturn & {
  id: string;
  label: string;
  hint?: string;
  autoComplete: string;
  shown: boolean;
  onToggle?: () => void;
  error?: FormFieldError;
};

export function PasswordField({ id, label, hint, autoComplete, shown, onToggle, error, ...input }: PasswordFieldProps) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id} className="font-semibold">
        {label}
      </FieldLabel>
      <InputGroup className={FIELD_CONTROL}>
        <InputGroupAddon className={FIELD_ICON}>
          <LockKeyhole />
        </InputGroupAddon>
        <InputGroupInput
          id={id}
          type={shown ? "text" : "password"}
          autoComplete={autoComplete}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={FIELD_INPUT}
          {...input}
        />
        {onToggle && (
          <InputGroupAddon align="inline-end" className="pr-2">
            <InputGroupButton
              size="icon-sm"
              aria-label="Show passwords"
              aria-pressed={shown}
              onClick={onToggle}
              className="text-muted-foreground [&>svg]:size-4.5"
            >
              {shown ? <EyeOff /> : <Eye />}
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      <FieldError id={`${id}-error`} errors={[error]} />
    </Field>
  );
}
