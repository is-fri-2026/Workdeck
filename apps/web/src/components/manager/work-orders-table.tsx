import { ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { UserAvatar } from "@/components/admin/user-avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { OrderPriority, OrderStatus } from "@/lib/labels";
import { formatDate, formatDuration, formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { OrderStatusBadge, PriorityBadge } from "./order-badges";

export type WorkOrderRow = {
  id: string;
  order_code: string;
  job_title: string;
  client_name: string;
  client_address: string;
  scheduled_start: string;
  estimated_minutes: number;
  status: OrderStatus;
  priority: OrderPriority;
  technician_names: string[];
  /** Opens the order in the details panel. */
  href: string;
};

/**
 * The company's orders (MGR-5). The whole row is one link that opens the
 * details panel, and the selected row is marked for assistive technology.
 */
export function WorkOrdersTable({ orders, selectedId }: { orders: WorkOrderRow[]; selectedId: string | undefined }) {
  return (
    <Table className="min-w-[56rem]">
      <TableHeader className="bg-muted/60">
        <TableRow className="hover:bg-transparent">
          <TableHead className="pl-5">Order</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Client &amp; address</TableHead>
          <TableHead>Technician</TableHead>
          <TableHead>Appointment</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-10 pr-5">
            <span className="sr-only">Open</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => {
          const selected = order.id === selectedId;
          const [first, ...others] = order.technician_names;
          return (
            <TableRow
              key={order.id}
              className={cn(
                "relative cursor-pointer focus-within:bg-muted/50",
                selected && "bg-brand-tint hover:bg-brand-tint",
              )}
            >
              <TableCell className="max-w-64 py-3 pl-5 align-top whitespace-normal">
                <Link
                  href={order.href}
                  scroll={false}
                  aria-current={selected ? "true" : undefined}
                  className="font-semibold text-foreground tabular-nums outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                >
                  {order.order_code}
                  <span className="sr-only">, {order.job_title}</span>
                </Link>
                <p className="mt-0.5 text-xs wrap-anywhere text-muted-foreground" aria-hidden="true">
                  {order.job_title}
                </p>
              </TableCell>
              <TableCell className="py-3 align-top">
                <PriorityBadge priority={order.priority} />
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
              <TableCell className="py-3 align-top whitespace-nowrap tabular-nums">
                <p className="text-foreground">{formatDate(order.scheduled_start)}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatTime(order.scheduled_start)} · {formatDuration(order.estimated_minutes * 60)}
                </p>
              </TableCell>
              <TableCell className="py-3 align-top">
                <OrderStatusBadge status={order.status} />
              </TableCell>
              <TableCell className="py-3 pr-5 align-top">
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
