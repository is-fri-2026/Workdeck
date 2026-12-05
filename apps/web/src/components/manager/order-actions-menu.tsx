"use client";

import { Ban, Ellipsis, Eye, Pencil } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cancelWorkOrder } from "@/app/(manager)/orders/actions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type OrderActionsMenuProps = {
  orderId: string;
  orderCode: string;
  /** Adds View order, a link to the order's details. */
  viewHref?: string;
  /** Adds Edit order, a link that opens the Edit sheet. Leave it out when the order can't be edited. */
  editHref?: string;
  /** Cancel order (MGR-9). Only for orders that have not started (A-41). */
  canCancel?: boolean;
  className?: string;
};

/**
 * The "…" menu of an order. The details panel uses it for Cancel order, and
 * the dashboard adds View and Edit (A-45).
 */
export function OrderActionsMenu({
  orderId,
  orderCode,
  viewHref,
  editHref,
  canCancel = true,
  className,
}: OrderActionsMenuProps) {
  const [confirming, setConfirming] = useState(false);
  const hasLinks = Boolean(viewHref || editHref);

  if (!hasLinks && !canCancel) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${orderCode}`}
              className={cn(className)}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {viewHref && (
            <DropdownMenuItem className="cursor-pointer" render={<Link href={viewHref} scroll={false} />}>
              <Eye />
              View order
            </DropdownMenuItem>
          )}
          {editHref && (
            <DropdownMenuItem className="cursor-pointer" render={<Link href={editHref} scroll={false} />}>
              <Pencil />
              Edit order
            </DropdownMenuItem>
          )}
          {hasLinks && canCancel && <DropdownMenuSeparator />}
          {canCancel && (
            <DropdownMenuItem variant="destructive" onClick={() => setConfirming(true)}>
              <Ban />
              Cancel order
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {canCancel && (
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
      )}
    </>
  );
}
