"use client";

import { unstable_rethrow } from "next/navigation";
import { CircleAlert } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { DIALOG_SURFACE } from "./styles";

const UNEXPECTED = "Something went wrong. Try again.";

export type ConfirmActionProps = {
  trigger: React.ReactNode;
  triggerClassName: string;
  triggerVariant: "outline" | "destructive";
  title: string;
  description: string;
  confirmLabel: string;
  confirmClassName: string;
  /** Returns an error message, or null when the action succeeded. */
  onConfirm: () => Promise<string | null>;
};

/** An action that asks first, and shows its error in the dialog (Design.md 5.1). */
export function ConfirmAction({
  trigger,
  triggerClassName,
  triggerVariant,
  title,
  description,
  confirmLabel,
  confirmClassName,
  onConfirm,
}: ConfirmActionProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      const message = await onConfirm();
      if (message) setError(message);
      else setOpen(false);
    } catch (error) {
      // A redirect from the action, such as an ended session, must reach Next.js.
      unstable_rethrow(error);
      setError(UNEXPECTED);
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        setError(null);
      }}
    >
      <AlertDialogTrigger render={<Button variant={triggerVariant} className={triggerClassName} />}>
        {trigger}
      </AlertDialogTrigger>
      <AlertDialogContent className={cn(DIALOG_SURFACE, "gap-5 p-6 data-[size=default]:max-w-md")}>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-semibold wrap-anywhere">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-sm">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter className="-mx-6 -mb-6 rounded-b-2xl px-6 py-4">
          <AlertDialogCancel className="h-10 bg-card px-4" disabled={pending}>
            Cancel
          </AlertDialogCancel>
          <Button type="button" className={confirmClassName} disabled={pending} onClick={confirm}>
            {pending && <Spinner data-icon="inline-start" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
