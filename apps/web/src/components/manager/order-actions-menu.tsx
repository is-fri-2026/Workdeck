"use client";

import { Ellipsis, Ban } from "lucide-react";
import { useState } from "react";
import { cancelWorkOrder } from "@/app/(manager)/orders/actions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** The "…" menu of an order that has not started. It holds Cancel order (MGR-9). */
export function OrderActionsMenu({ orderId, orderCode }: { orderId: string; orderCode: string }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Order actions" />}>
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem variant="destructive" onClick={() => setConfirming(true)}>
            <Ban />
            Cancel order
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmAction
        open={confirming}
        onOpenChange={setConfirming}
        title={`Cancel ${orderCode}?`}
        description={`${orderCode} will be marked as cancelled and its technicians will be notified. It stays in the list, and this cannot be undone.`}
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        confirmClassName="h-10 bg-destructive px-4 font-semibold text-white hover:bg-destructive/90 focus-visible:ring-destructive/30"
        onConfirm={async () => {
          const result = await cancelWorkOrder(orderId);
          return result.ok ? null : result.error;
        }}
      />
    </>
  );
}
