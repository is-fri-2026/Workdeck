"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, CircleAlert, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ScreenLoader } from "@/components/brand/screen-loader";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { SIGN_IN_FAILED } from "@/lib/errors";
import { signInSchema, type SignInResult, type SignInValues } from "./schema";

const FIELD_CONTROL = "h-11 bg-card";
const FIELD_INPUT = "text-[15px] md:text-[15px] placeholder:text-subtle-foreground";
const FIELD_ICON = "pl-3.5 [&>svg]:size-4.5";

/** How long the ring takes to fill, and how long the full ring stays before the app opens. */
const SIGN_IN_LOADER_MS = 1000;
const SIGN_IN_HOLD_MS = 300;

type LoginFormProps = {
  /** A message from a forced sign-out (`/login?reason=`), shown until the next attempt. */
  initialMessage: string | null;
  className?: string;
};

export function LoginForm({ initialMessage, className }: LoginFormProps) {
  const [message, setMessage] = useState(initialMessage);
  const [showPassword, setShowPassword] = useState(false);
  // Set once the sign-in worked. While set, the loader covers the page.
  const [destination, setDestination] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!destination) return;
    router.prefetch(destination);
    // The loader stays up until the new page renders, even if that takes longer.
    const timer = setTimeout(
      () => router.replace(destination),
      SIGN_IN_LOADER_MS + SIGN_IN_HOLD_MS,
    );
    return () => clearTimeout(timer);
  }, [destination, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  // handleSubmit validates first, so an invalid form never reaches the server.
  const onSubmit = handleSubmit(async (values) => {
    setMessage(null);
    try {
      const response = await fetch("/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const result: SignInResult = await response.json();
      if (result.ok) setDestination(result.home);
      else setMessage(result.error);
    } catch {
      // Offline, or a reply that is not JSON.
      setMessage(SIGN_IN_FAILED);
    }
  });

  return (
    <>
      <form
        onSubmit={onSubmit}
        noValidate
        inert={destination !== null}
        className={cn("flex flex-col gap-6", className)}
      >
        {message && (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
            <CircleAlert />
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        <FieldGroup className="gap-6">
          <Field data-invalid={errors.email ? true : undefined}>
            <FieldLabel htmlFor="email" className="font-semibold">
              Email address
            </FieldLabel>
            <InputGroup className={FIELD_CONTROL}>
              <InputGroupAddon className={FIELD_ICON}>
                <Mail />
              </InputGroupAddon>
              <InputGroupInput
                id="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="name@company.com"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? "email-error" : undefined}
                className={FIELD_INPUT}
                {...register("email")}
              />
            </InputGroup>
            <FieldError id="email-error" errors={[errors.email]} />
          </Field>

          <Field data-invalid={errors.password ? true : undefined}>
            <FieldLabel htmlFor="password" className="font-semibold">
              Password
            </FieldLabel>
            <InputGroup className={FIELD_CONTROL}>
              <InputGroupAddon className={FIELD_ICON}>
                <LockKeyhole />
              </InputGroupAddon>
              <InputGroupInput
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? "password-error" : undefined}
                className={FIELD_INPUT}
                {...register("password")}
              />
              <InputGroupAddon align="inline-end" className="pr-2">
                <InputGroupButton
                  size="icon-sm"
                  aria-label="Show password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((shown) => !shown)}
                  className="text-muted-foreground [&>svg]:size-4.5"
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <FieldError id="password-error" errors={[errors.password]} />
          </Field>
        </FieldGroup>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-12 w-full text-[15px] font-semibold hover:bg-brand-hover"
        >
          {isSubmitting && <Spinner data-icon="inline-start" />}
          Sign in to Workdeck
          {!isSubmitting && <ArrowRight data-icon="inline-end" className="size-4.5" />}
        </Button>
      </form>
      {destination && <ScreenLoader label="Signing you in" durationMs={SIGN_IN_LOADER_MS} />}
    </>
  );
}
