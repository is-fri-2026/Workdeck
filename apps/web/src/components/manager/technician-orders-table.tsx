import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  ConfirmationState,
  OrderCategory,
  OrderPriority,
  OrderStatus,
  WorkState,
} from "@/lib/labels";
import { formatDate, formatDuration, formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import {
  CategoryBadge,
  ConfirmationBadge,
  OrderStatusBadge,
  PriorityBadge,
  WorkStateBadge,
} from "./order-badges";

export type TechnicianOrderRow = {
  id: string;
  order_code: string;
  job_title: string;
  client_name: string;
  scheduled_start: string;
  estimated_minutes: number;
  status: OrderStatus;
  priority: OrderPriority;
  category: OrderCategory;
  confirmation: ConfirmationState;
  work_state: WorkState;
};

/**
 * A technician's orders (P-4, P-5). Rows are not links until the order details
 * screen exists (decision 11). `compact` is the shorter variant on the profile.
 */
export function TechnicianOrdersTable({
  orders,
  compact = false,
}: {
  orders: TechnicianOrderRow[];
  compact?: boolean;
}) {
  const cell = compact ? "py-2.5" : "py-3";
  return (
    <Table className="min-w-[56rem]">
      <TableHeader className="bg-muted/60">
        <TableRow className="hover:bg-transparent">
          <TableHead className="pl-5">Order</TableHead>
          <TableHead>Job</TableHead>
          <TableHead>Appointment</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="pr-5">Technician</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id}>
            <TableCell className={cn(cell, "pl-5 align-top font-semibold whitespace-nowrap tabular-nums")}>
              {order.order_code}
            </TableCell>
            <TableCell className={cn(cell, "max-w-64 align-top whitespace-normal")}>
              <p className="font-medium wrap-anywhere text-foreground">{order.job_title}</p>
              <p className="mt-0.5 text-xs wrap-anywhere text-muted-foreground">{order.client_name}</p>
            </TableCell>
            <TableCell className={cn(cell, "align-top whitespace-nowrap tabular-nums")}>
              <p className="text-foreground">{formatDate(order.scheduled_start)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatTime(order.scheduled_start)} · {formatDuration(order.estimated_minutes * 60)}
              </p>
            </TableCell>
            <TableCell className={cn(cell, "align-top")}>
              <OrderStatusBadge status={order.status} />
            </TableCell>
            <TableCell className={cn(cell, "align-top")}>
              <PriorityBadge priority={order.priority} />
            </TableCell>
            <TableCell className={cn(cell, "align-top")}>
              <CategoryBadge category={order.category} />
            </TableCell>
            <TableCell className={cn(cell, "pr-5 align-top")}>
              <div className="flex flex-col items-start gap-1">
                <ConfirmationBadge state={order.confirmation} />
                <WorkStateBadge state={order.work_state} />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
