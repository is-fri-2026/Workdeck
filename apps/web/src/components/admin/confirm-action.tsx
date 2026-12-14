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
  /** Left out when another control opens the dialog through `open`. */
  trigger?: React.ReactNode;
  triggerClassName?: string;
  triggerVariant?: "outline" | "destructive";
  title: string;
  description: string;
  confirmLabel: string;
  confirmClassName: string;
  /** Returns an error message, or null when the action succeeded. */
  onConfirm: () => Promise<string | null>;
  /** Extra content between the description and the buttons, such as a typed confirmation. */
  children?: React.ReactNode;
  /** Keeps the confirm button disabled, such as until a typed name matches. */
  confirmDisabled?: boolean;
  /** The button that closes the dialog without acting. Defaults to "Cancel". */
  cancelLabel?: string;
  /** Controlled use, such as a menu item that opens the dialog. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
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
  children,
  confirmDisabled = false,
  cancelLabel = "Cancel",
  open: controlledOpen,
  onOpenChange,
}: ConfirmActionProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const setOpen = (next: boolean) => {
    setOwnOpen(next);
    onOpenChange?.(next);
  };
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
      {trigger && (
        <AlertDialogTrigger render={<Button variant={triggerVariant} className={triggerClassName} />}>
          {trigger}
        </AlertDialogTrigger>
      )}
      <AlertDialogContent className={cn(DIALOG_SURFACE, "gap-5 p-6 data-[size=default]:max-w-md")}>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-semibold wrap-anywhere">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-sm">{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {error && (
          <Alert variant="destructive" className="border-destructive/30 bg-destructive/5 px-3 py-2.5">
            <CircleAlert />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <AlertDialogFooter className="-mx-6 -mb-6 rounded-b-2xl px-6 py-4">
          <AlertDialogCancel className="h-10 bg-card px-4" disabled={pending}>
            {cancelLabel}
          </AlertDialogCancel>
          <Button
            type="button"
            className={confirmClassName}
            disabled={pending || confirmDisabled}
            onClick={confirm}
          >
            {pending && <Spinner data-icon="inline-start" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
