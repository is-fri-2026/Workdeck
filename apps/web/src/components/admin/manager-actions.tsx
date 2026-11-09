"use client";

import { unstable_rethrow } from "next/navigation";
import { CircleAlert, KeyRound, UserX } from "lucide-react";
import { useState } from "react";
import { deactivateManager, resetManagerPassword } from "@/app/(admin)/admin/actions";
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
import { CredentialsDialog, type ShownCredential } from "./credentials-dialog";
import { DIALOG_SURFACE, PRIMARY_ACTION } from "./styles";

const UNEXPECTED = "Something went wrong. Try again.";
const ROW_BUTTON = "h-8 px-2.5";

/** Reset password and Deactivate for an active manager (ADM-4, AD-11, AD-12). */
export function ManagerActions({ userId, name }: { userId: string; name: string }) {
  const [credential, setCredential] = useState<ShownCredential | null>(null);

  return (
    <div className="flex flex-wrap justify-end gap-2">
      <ConfirmAction
        trigger={
          <>
            <KeyRound data-icon="inline-start" />
            Reset password
          </>
        }
        triggerClassName={cn(ROW_BUTTON, "bg-card")}
        triggerVariant="outline"
        title={`Reset the password of ${name}?`}
        description={`Workdeck generates a new temporary password and shows it once. The current password stops working, and ${name} must change the new one at the next sign-in.`}
        confirmLabel="Reset password"
        confirmClassName={PRIMARY_ACTION}
        onConfirm={async () => {
          const result = await resetManagerPassword(userId);
          if (!result.ok) return result.error;
          setCredential(result.data);
          return null;
        }}
      />
      <ConfirmAction
        trigger={
          <>
            <UserX data-icon="inline-start" />
            Deactivate
          </>
        }
        triggerClassName={ROW_BUTTON}
        triggerVariant="destructive"
        title={`Deactivate ${name}?`}
        description={`${name} can no longer sign in to Workdeck. This cannot be undone. Their entries in the activity log stay.`}
        confirmLabel="Deactivate manager"
        confirmClassName="h-10 bg-destructive px-4 font-semibold text-white hover:bg-destructive/90 focus-visible:ring-destructive/30"
        onConfirm={async () => {
          const result = await deactivateManager(userId);
          return result.ok ? null : result.error;
        }}
      />
      <CredentialsDialog
        credentials={credential ? [credential] : null}
        title="New temporary password"
        description={`Share these sign-in details with ${name}.`}
        onClose={() => setCredential(null)}
      />
    </div>
  );
}

type ConfirmActionProps = {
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
function ConfirmAction({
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
