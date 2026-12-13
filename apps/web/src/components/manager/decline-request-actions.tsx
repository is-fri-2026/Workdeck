"use client";

import { Check, X } from "lucide-react";
import { decideDeclineRequest } from "@/app/(manager)/orders/actions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { PRIMARY_ACTION } from "@/components/admin/styles";

const SMALL_TRIGGER = "h-8 bg-card px-2.5";

type DeclineRequestActionsProps = {
  requestId: string;
  technicianName: string;
  orderCode: string;
  /** Approving removes the only technician, so the order returns to New (AC-5). */
  isLastTechnician: boolean;
};

/**
 * Approve decline and Reject decline under a technician's decline reason
 * (MGR-10, A-81). An approval can be undone by assigning the technician again,
 * so neither action uses the destructive treatment (Design.md 5.1).
 */
export function DeclineRequestActions({
  requestId,
  technicianName,
  orderCode,
  isLastTechnician,
}: DeclineRequestActionsProps) {
  async function decide(approve: boolean) {
    const result = await decideDeclineRequest(requestId, approve);
    return result.ok ? null : result.error;
  }

  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmAction
        trigger={
          <>
            <Check data-icon="inline-start" />
            Approve decline
          </>
        }
        triggerVariant="outline"
        triggerClassName={SMALL_TRIGGER}
        title={`Approve the decline of ${technicianName}?`}
        description={`${technicianName} is removed from ${orderCode} and notified. ${
          isLastTechnician ? "Nobody is left on the order, so it returns to New." : "The other technicians stay."
        }`}
        confirmLabel="Approve decline"
        confirmClassName={PRIMARY_ACTION}
        cancelLabel="Go back"
        onConfirm={() => decide(true)}
      />
      <ConfirmAction
        trigger={
          <>
            <X data-icon="inline-start" />
            Reject decline
          </>
        }
        triggerVariant="outline"
        triggerClassName={SMALL_TRIGGER}
        title={`Reject the decline of ${technicianName}?`}
        description={`${technicianName} stays on ${orderCode} as Accepted and must carry out the service. They are notified.`}
        confirmLabel="Reject decline"
        confirmClassName={PRIMARY_ACTION}
        cancelLabel="Go back"
        onConfirm={() => decide(false)}
      />
    </div>
  );
}
