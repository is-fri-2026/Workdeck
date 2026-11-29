"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CalendarClock, ClipboardCheck, Clock, GripVertical, PackageOpen, Search, X } from "lucide-react";
import { useState } from "react";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import type { OrderSummary } from "@/lib/calendar";
import { formatDateTime, formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CATEGORY_ICONS, PriorityBadge } from "../order-badges";
import { CATEGORY_STYLES, openOnEnter } from "./calendar-block";
import type { DragData, DropData } from "./drag-types";

/*
 * Every `new` order, whatever the visible range, by priority and then
 * appointment (A-64). Cards are dragged onto a technician to schedule them, and
 * a block dragged back here removes that technician (A-60).
 */

type UnassignedPanelProps = {
  orders: OrderSummary[];
  now: number;
  /** False in Month view, which is read only (A-58). */
  draggable: boolean;
  /** A block is being dragged, so the drop zone invites it. */
  blockDragging: boolean;
  onOpenOrder: (orderId: string) => void;
  className?: string;
};

function matches(order: OrderSummary, query: string): boolean {
  if (!query) return true;
  return [order.orderCode, order.jobTitle, order.clientName, order.clientAddress].some((value) =>
    value.toLowerCase().includes(query),
  );
}

export function UnassignedPanel({ orders, now, draggable, blockDragging, onOpenOrder, className }: UnassignedPanelProps) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const shown = orders.filter((order) => matches(order, query));
  const data: DropData = { kind: "unassigned", label: "the unassigned orders" };
  const { setNodeRef, isOver } = useDroppable({ id: "unassigned", data });

  return (
    <section
      ref={setNodeRef}
      aria-labelledby="unassigned-title"
      className={cn(
        "flex min-h-0 flex-col rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition-colors duration-150",
        isOver && blockDragging && "border-primary bg-brand-tint/50",
        className,
      )}
    >
      <header className="flex flex-col gap-3 border-b border-border p-4">
        <h2 id="unassigned-title" className="text-[15px] font-semibold text-foreground">
          Unassigned orders <span className="font-medium text-muted-foreground tabular-nums">({orders.length})</span>
        </h2>
        <InputGroup className="h-9 bg-card">
          <InputGroupAddon className="pl-2.5 [&>svg]:size-4">
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={search}
            aria-label="Search unassigned orders"
            placeholder="Search unassigned orders"
            onChange={(event) => setSearch(event.target.value)}
            className="text-sm placeholder:text-subtle-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <InputGroupAddon align="inline-end" className="pr-1.5">
              <InputGroupButton
                size="icon-xs"
                aria-label="Clear the search"
                onClick={() => setSearch("")}
                className="text-muted-foreground"
              >
                <X />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {orders.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ClipboardCheck className="size-5" aria-hidden="true" />
            </span>
            <p className="text-sm font-semibold text-foreground">Every order has a technician.</p>
            <p className="text-xs text-muted-foreground">New orders without a technician appear here.</p>
          </div>
        ) : shown.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-muted-foreground">No unassigned orders match the search.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {shown.map((order) => (
              <li key={order.id}>
                <UnassignedCard order={order} now={now} draggable={draggable} onOpen={onOpenOrder} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div
        className={cn(
          "m-3 mt-0 flex flex-col items-center gap-1 rounded-xl border-2 border-dashed px-4 py-4 text-center transition-colors duration-150",
          blockDragging
            ? isOver
              ? "border-primary bg-brand-tint text-primary"
              : "border-primary/50 text-primary"
            : "border-border text-muted-foreground",
        )}
      >
        <PackageOpen className="size-5" aria-hidden="true" />
        <p className="text-sm font-semibold">
          {blockDragging ? "Drop here to unassign" : "Drag an order onto the calendar"}
        </p>
        <p className="text-xs">
          {blockDragging ? "The technician is removed from the order." : "to assign a technician and a time."}
        </p>
      </div>
    </section>
  );
}

function UnassignedCard({
  order,
  now,
  draggable,
  onOpen,
}: {
  order: OrderSummary;
  now: number;
  draggable: boolean;
  onOpen: (orderId: string) => void;
}) {
  const data: DragData = { kind: "card", order, label: `${order.orderCode}, ${order.jobTitle}` };
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `card:${order.id}`,
    data,
    disabled: !draggable,
  });
  const Icon = CATEGORY_ICONS[order.category];
  const overdue = Date.parse(order.scheduledStart) < now;
  const open = () => onOpen(order.id);

  return (
    <div
      ref={setNodeRef}
      {...(draggable ? attributes : {})}
      {...(draggable ? listeners : {})}
      role="button"
      tabIndex={0}
      aria-label={`${order.orderCode}, ${order.jobTitle}, ${order.clientName}${overdue ? ", overdue" : ""}`}
      title={`${order.orderCode} · ${order.jobTitle}\nAppointment ${formatDateTime(order.scheduledStart)}`}
      onClick={open}
      onKeyDown={openOnEnter(open, draggable ? listeners : undefined)}
      className={cn(
        "flex items-start gap-3 rounded-lg border border-border bg-card p-3 outline-none transition-[box-shadow,opacity] duration-150 hover:shadow-[0_4px_10px_rgba(15,23,42,0.07)] focus-visible:ring-3 focus-visible:ring-ring/50",
        draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        isDragging && "opacity-40",
      )}
    >
      <span
        className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", CATEGORY_STYLES[order.category].tile)}
      >
        <Icon className="size-4.5" aria-hidden="true" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-sm font-semibold text-foreground">{order.jobTitle}</p>
        <p className="truncate text-xs text-muted-foreground">
          {order.clientName} · {order.clientAddress}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground tabular-nums">
            <Clock className="size-3.5" aria-hidden="true" />
            {formatDuration(order.estimatedMinutes * 60)}
          </span>
          <PriorityBadge priority={order.priority} className="h-5 px-1.5 text-[11px]" />
          {overdue && (
            <span className="inline-flex h-5 items-center gap-1 rounded-md bg-status-waiting px-1.5 text-[11px] font-semibold text-status-waiting-foreground">
              <CalendarClock className="size-3" aria-hidden="true" />
              Overdue
            </span>
          )}
        </div>
      </div>
      {draggable && <GripVertical className="mt-2 size-4 shrink-0 text-subtle-foreground" aria-hidden="true" />}
    </div>
  );
}
