import { ChevronRight, ClipboardList, MapPin } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/admin/button-link";
import { EmptyState } from "@/components/admin/empty-state";
import { SURFACE } from "@/components/admin/styles";
import { UserAvatar } from "@/components/admin/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { OrderCategory, OrderPriority, OrderStatus } from "@/lib/labels";
import { orderPermissions } from "@/lib/orders";
import { cn } from "@/lib/utils";
import { OrderActionsMenu } from "./order-actions-menu";
import { CategoryBadge, OrderStatusBadge, PriorityBadge } from "./order-badges";

export type ActiveOrderRow = {
  id: string;
  order_code: string;
  job_title: string;
  category: OrderCategory;
  client_name: string;
  client_address: string;
  technician_names: string[];
  priority: OrderPriority;
  status: OrderStatus;
};

type ActiveOrdersCardProps = {
  orders: ActiveOrderRow[];
  /** Every active order with an appointment today, not only the rows shown. */
  totalCount: number;
  /** The same filter on /orders. */
  viewAllHref: string;
};

function orderHref(id: string, edit = false): string {
  return `/orders?order=${id}${edit ? "&edit=1" : ""}`;
}

/**
 * Today's active orders on the dashboard (MGR-2, A-45). A row opens the order
 * on /orders, and its menu offers View, Edit and, before work starts, Cancel.
 */
export function ActiveOrdersCard({ orders, totalCount, viewAllHref }: ActiveOrdersCardProps) {
  return (
    <section className={cn(SURFACE, "flex min-w-0 flex-col")} aria-labelledby="active-orders-title">
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-primary">
            <ClipboardList className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="active-orders-title" className="text-lg leading-snug font-semibold text-foreground">
              Active work orders
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Waiting, scheduled and in-progress orders with an appointment today.
            </p>
          </div>
        </div>
        <ButtonLink href={viewAllHref} variant="outline" className="h-9 bg-card">
          View all
          {totalCount > 0 && <span className="text-muted-foreground tabular-nums">({totalCount})</span>}
          <ChevronRight data-icon="inline-end" aria-hidden="true" />
        </ButtonLink>
      </header>

      {orders.length > 0 ? (
        <div className="overflow-x-auto border-t border-border">
          <Table className="min-w-[56rem]">
            <TableHeader className="bg-muted/60">
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5">Order</TableHead>
                <TableHead>Client &amp; address</TableHead>
                <TableHead>Technician</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12 pr-5">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => {
                const permissions = orderPermissions(order.status);
                const [first, ...others] = order.technician_names;
                return (
                  <TableRow key={order.id} className="relative cursor-pointer focus-within:bg-muted/50">
                    <TableCell className="py-3 pl-5 align-top">
                      <Link
                        href={orderHref(order.id)}
                        className="font-semibold text-primary tabular-nums outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                      >
                        {order.order_code}
                        <span className="sr-only">, {order.job_title}</span>
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-64 py-3 align-top whitespace-normal">
                      <p className="font-medium wrap-anywhere text-foreground">{order.client_name}</p>
                      <p className="mt-0.5 flex items-start gap-1 text-xs wrap-anywhere text-muted-foreground">
                        <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                        {order.client_address}
                      </p>
                    </TableCell>
                    <TableCell className="py-3 align-top">
                      {first ? (
                        <div
                          className="flex items-center gap-2"
                          role="group"
                          aria-label={`Technicians: ${order.technician_names.join(", ")}`}
                        >
                          <UserAvatar name={first} size="sm" />
                          <span className="text-sm whitespace-nowrap text-foreground">
                            {first}
                            {others.length > 0 && (
                              <span className="ml-1 text-xs font-semibold text-muted-foreground tabular-nums">
                                +{others.length}
                              </span>
                            )}
                          </span>
                        </div>
                      ) : (
                        <span className="text-sm text-muted-foreground">Not assigned</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-56 py-3 align-top whitespace-normal">
                      <p className="font-medium wrap-anywhere text-foreground">{order.job_title}</p>
                      <CategoryBadge category={order.category} className="mt-1" />
                    </TableCell>
                    <TableCell className="py-3 align-top">
                      <PriorityBadge priority={order.priority} />
                    </TableCell>
                    <TableCell className="py-3 align-top">
                      <OrderStatusBadge status={order.status} />
                    </TableCell>
                    <TableCell className="py-2.5 pr-5 align-top">
                      <OrderActionsMenu
                        orderId={order.id}
                        orderCode={order.order_code}
                        viewHref={orderHref(order.id)}
                        editHref={permissions.canEdit ? orderHref(order.id, true) : undefined}
                        canCancel={permissions.canCancel}
                        className="relative z-10"
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState
          icon="orders"
          className="border-t border-border"
          title="No active work orders today."
          description="Orders that are waiting, scheduled or in progress today appear here."
        />
      )}
    </section>
  );
}
