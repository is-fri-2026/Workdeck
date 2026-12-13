"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { PasswordField } from "../../(auth)/change-password/change-password-form";
import { changePassword } from "./actions";
import { FormNotice } from "./change-email-form";
import { changeOwnPasswordSchema, type ChangeOwnPasswordValues } from "./schema";

type Notice = { kind: "error" | "success"; text: string };

const EMPTY: ChangeOwnPasswordValues = { current_password: "", new_password: "", confirm: "" };

export function ChangePasswordForm() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [showPasswords, setShowPasswords] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangeOwnPasswordValues>({
    resolver: zodResolver(changeOwnPasswordSchema),
    defaultValues: EMPTY,
  });

  // handleSubmit validates first, so an invalid form never reaches the server.
  const onSubmit = handleSubmit(async (values) => {
    setNotice(null);
    try {
      const result = await changePassword(values);
      if (result.ok) {
        reset(EMPTY);
        setShowPasswords(false);
        setNotice({ kind: "success", text: "Your password has been changed." });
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
        <PasswordField
          id="current-password"
          label="Current password"
          autoComplete="current-password"
          shown={showPasswords}
          onToggle={() => setShowPasswords((shown) => !shown)}
          error={errors.current_password}
          {...register("current_password")}
        />
        <PasswordField
          id="profile-new-password"
          label="New password"
          hint="8 to 72 characters."
          autoComplete="new-password"
          shown={showPasswords}
          error={errors.new_password}
          {...register("new_password")}
        />
        <PasswordField
          id="profile-confirm-password"
          label="Confirm new password"
          autoComplete="new-password"
          shown={showPasswords}
          error={errors.confirm}
          {...register("confirm")}
        />
      </FieldGroup>

      <Button type="submit" disabled={isSubmitting} className="h-10 self-start px-5 font-semibold hover:bg-brand-hover">
        {isSubmitting && <Spinner data-icon="inline-start" />}
        Change password
      </Button>
    </form>
  );
}
