"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, CircleCheck, Mail } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { PasswordField } from "../../(auth)/change-password/change-password-form";
import { changeEmail } from "./actions";
import { changeEmailSchema, type ChangeEmailValues } from "./schema";

type Notice = { kind: "error" | "success"; text: string };

const EMPTY: ChangeEmailValues = { email: "", current_password: "" };

export function ChangeEmailForm() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangeEmailValues>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: EMPTY,
  });

  // handleSubmit validates first, so an invalid form never reaches the server.
  const onSubmit = handleSubmit(async (values) => {
    setNotice(null);
    try {
      const result = await changeEmail(values);
      if (result.ok) {
        reset(EMPTY);
        setShowPassword(false);
        setNotice({ kind: "success", text: "Your email has been changed. Use it the next time you sign in." });
      } else {
        setNotice({ kind: "error", text: result.error });
      }
    } catch {
      setNotice({ kind: "error", text: "Something went wrong. Try again." });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-md flex-col gap-5">
      {notice && <FormNotice notice={notice} />}

      <FieldGroup className="gap-5">
        <Field data-invalid={errors.email ? true : undefined}>
          <FieldLabel htmlFor="new-email" className="font-semibold">
            New email
          </FieldLabel>
          <InputGroup className="h-11 bg-card">
            <InputGroupAddon className="pl-3.5 [&>svg]:size-4.5">
              <Mail />
            </InputGroupAddon>
            <InputGroupInput
              id="new-email"
              type="email"
              autoComplete="email"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "new-email-error" : undefined}
              className="text-[15px] md:text-[15px] placeholder:text-subtle-foreground"
              {...register("email")}
            />
          </InputGroup>
          <FieldError id="new-email-error" errors={[errors.email]} />
        </Field>
        <PasswordField
          id="email-current-password"
          label="Current password"
          hint="Needed to confirm that it is you."
          autoComplete="current-password"
          shown={showPassword}
          onToggle={() => setShowPassword((shown) => !shown)}
          error={errors.current_password}
          {...register("current_password")}
        />
      </FieldGroup>

      <Button type="submit" disabled={isSubmitting} className="h-10 self-start px-5 font-semibold hover:bg-brand-hover">
        {isSubmitting && <Spinner data-icon="inline-start" />}
        Change email
      </Button>
    </form>
  );
}

export function FormNotice({ notice }: { notice: Notice }) {
  const isError = notice.kind === "error";
  return (
    <Alert
      variant={isError ? "destructive" : "default"}
      className={isError ? "border-destructive/30 bg-destructive/5 px-3 py-2.5" : "px-3 py-2.5"}
      role={isError ? "alert" : "status"}
    >
      {isError ? <CircleAlert /> : <CircleCheck />}
      <AlertDescription>{notice.text}</AlertDescription>
    </Alert>
  );
}
