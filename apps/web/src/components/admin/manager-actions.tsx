"use client";

import { KeyRound, UserX } from "lucide-react";
import { useState } from "react";
import { deactivateManager, resetManagerPassword } from "@/app/(admin)/admin/actions";
import { cn } from "@/lib/utils";
import { ConfirmAction } from "./confirm-action";
import { CredentialsDialog, type ShownCredential } from "./credentials-dialog";
import { PRIMARY_ACTION } from "./styles";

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
