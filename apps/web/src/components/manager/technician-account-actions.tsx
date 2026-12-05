"use client";

import { KeyRound, UserX } from "lucide-react";
import { useState } from "react";
import { deactivateTechnician, resetTechnicianPassword } from "@/app/(manager)/team/actions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { CredentialsDialog, type ShownCredential } from "@/components/admin/credentials-dialog";
import { PRIMARY_ACTION, SURFACE } from "@/components/admin/styles";
import { cn } from "@/lib/utils";

type TechnicianAccountActionsProps = {
  technicianId: string;
  name: string;
  /** True until the technician signs in with the temporary password. */
  mustChangePassword: boolean;
};

/** Password and deactivation, at the bottom of the profile (P-9, P-10, MGR-12, MGR-13). */
export function TechnicianAccountActions({
  technicianId,
  name,
  mustChangePassword,
}: TechnicianAccountActionsProps) {
  const [credential, setCredential] = useState<ShownCredential | null>(null);
  const passwordLabel = mustChangePassword ? "Generate new password" : "Reset password";

  return (
    <section className={cn(SURFACE, "flex flex-col gap-5 p-5 sm:p-6")} aria-labelledby="account-actions-title">
      <div>
        <h2 id="account-actions-title" className="text-lg font-semibold text-foreground">
          Account
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the sign-in of {name}. Their order history and statistics stay after deactivation.
        </p>
      </div>

      <div className="flex flex-wrap gap-3">
        <ConfirmAction
          trigger={
            <>
              <KeyRound data-icon="inline-start" />
              {passwordLabel}
            </>
          }
          triggerClassName="h-10 bg-card px-4"
          triggerVariant="outline"
          title={`${passwordLabel} for ${name}?`}
          description={`Workdeck generates a new temporary password and shows it once. The current password stops working, and ${name} must change the new one at the next sign-in.`}
          confirmLabel={passwordLabel}
          confirmClassName={PRIMARY_ACTION}
          onConfirm={async () => {
            const result = await resetTechnicianPassword(technicianId);
            if (!result.ok) return result.error;
            setCredential(result.data);
            return null;
          }}
        />
        <ConfirmAction
          trigger={
            <>
              <UserX data-icon="inline-start" />
              Deactivate technician
            </>
          }
          triggerClassName="h-10 px-4"
          triggerVariant="destructive"
          title={`Deactivate ${name}?`}
          description={`${name} can no longer sign in to Workdeck, and the profile is no longer shown in the team. This cannot be undone. Their order history and statistics stay.`}
          confirmLabel="Deactivate technician"
          confirmClassName="h-10 bg-destructive px-4 font-semibold text-white hover:bg-destructive/90 focus-visible:ring-destructive/30"
          onConfirm={async () => {
            const result = await deactivateTechnician(technicianId);
            return result.ok ? null : result.error;
          }}
        />
      </div>

      <CredentialsDialog
        credentials={credential ? [credential] : null}
        title="New temporary password"
        description={`Share these sign-in details with ${name}.`}
        accountNoun="technician"
        onClose={() => setCredential(null)}
      />
    </section>
  );
}
