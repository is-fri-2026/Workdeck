"use client";

import { useDraggable, type DraggableSyntheticListeners } from "@dnd-kit/core";
import { CircleAlert, Clock, Lock } from "lucide-react";
import type { KeyboardEvent } from "react";
import {
  blockExtent,
  isChangeable,
  type BlockExtent,
  type CalendarEntry,
  type OrderSummary,
} from "@/lib/calendar";
import { CONFIRMATION_LABELS, ORDER_CATEGORY_LABELS, ORDER_STATUS_LABELS, type OrderCategory } from "@/lib/labels";
import { formatDayLong, formatDuration, formatTime, todayString } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CATEGORY_ICONS } from "../order-badges";
import type { DragData } from "./drag-types";

/*
 * Calendar blocks (A-62, A-63). The Day block is placed by the timeline and can
 * be dragged and resized while the order has not started (A-60). The Week block
 * is the compact form. Colors come from the category tokens (Design.md 2.4).
 */

/** Category classes, written out so Tailwind can see them. */
export const CATEGORY_STYLES: Record<
  OrderCategory,
  { fill: string; text: string; border: string; outline: string; tile: string }
> = {
  service: {
    fill: "bg-category-service",
    text: "text-category-service-foreground",
    border: "border-category-service-foreground/25",
    outline: "border-category-service-foreground/50",
    tile: "bg-category-service text-category-service-foreground",
  },
  installation: {
    fill: "bg-category-installation",
    text: "text-category-installation-foreground",
    border: "border-category-installation-foreground/25",
    outline: "border-category-installation-foreground/50",
    tile: "bg-category-installation text-category-installation-foreground",
  },
  breakdown: {
    fill: "bg-category-breakdown",
    text: "text-category-breakdown-foreground",
    border: "border-category-breakdown-foreground/25",
    outline: "border-category-breakdown-foreground/50",
    tile: "bg-category-breakdown text-category-breakdown-foreground",
  },
  inspection: {
    fill: "bg-category-inspection",
    text: "text-category-inspection-foreground",
    border: "border-category-inspection-foreground/25",
    outline: "border-category-inspection-foreground/50",
    tile: "bg-category-inspection text-category-inspection-foreground",
  },
  administration: {
    fill: "bg-category-administration",
    text: "text-category-administration-foreground",
    border: "border-category-administration-foreground/25",
    outline: "border-category-administration-foreground/50",
    tile: "bg-category-administration text-category-administration-foreground",
  },
};

function timeRange(start: number | string, end: number | string): string {
  return `${formatTime(start)}–${formatTime(end)}`;
}

/** The tooltip names the confirmation state (A-63) and the planned and actual times (A-62). */
function blockTitle(entry: CalendarEntry, extent: BlockExtent): string {
  const lines = [
    `${entry.orderCode} · ${entry.jobTitle}`,
    `${entry.clientName} · ${entry.clientAddress}`,
    `${ORDER_CATEGORY_LABELS[entry.category]} · ${ORDER_STATUS_LABELS[entry.status]}`,
    `Planned ${formatDayLong(todayString(new Date(entry.scheduledStart)))}, ${timeRange(entry.scheduledStart, entry.scheduledEnd)}`,
  ];
  if (extent.actual) {
    lines.push(
      `Actual ${formatTime(extent.actual.start)}–${extent.live ? "now" : formatTime(extent.actual.end)}` +
        (entry.enteredByManager ? " (entered by manager)" : ""),
    );
  }
  lines.push(`Confirmation: ${CONFIRMATION_LABELS[entry.confirmation]}`);
  if (!isChangeable(entry.status)) {
    lines.push(entry.status === "completed" ? "Completed, locked" : "Work has started, locked");
  }
  return lines.join("\n");
}

function blockLabel(entry: CalendarEntry): string {
  return `${entry.orderCode}, ${entry.jobTitle}, ${timeRange(entry.scheduledStart, entry.scheduledEnd)}, ${CONFIRMATION_LABELS[entry.confirmation]}`;
}

/** Pending, accepted or decline requested, so color is never the only signal (A-63). */
function ConfirmationIcon({ entry }: { entry: CalendarEntry }) {
  if (entry.confirmation === "pending") {
    return <Clock className="size-3.5 shrink-0" aria-label="Pending confirmation" />;
  }
  if (entry.confirmation === "decline_requested") {
    return <CircleAlert className="size-3.5 shrink-0 text-destructive" aria-label="Decline requested" />;
  }
  return null;
}

function LockIcon({ entry }: { entry: CalendarEntry }) {
  if (isChangeable(entry.status)) return null;
  return <Lock className="size-3 shrink-0 opacity-70" aria-label="Locked" />;
}

/** Enter opens the order. Space starts a keyboard drag (the sensor's own key). */
export function openOnEnter(
  onOpen: () => void,
  listeners: DraggableSyntheticListeners,
): (event: KeyboardEvent<HTMLElement>) => void {
  return (event) => {
    listeners?.onKeyDown?.(event);
    if (event.key === "Enter") {
      event.preventDefault();
      onOpen();
    }
  };
}

export function blockKey(entry: Pick<CalendarEntry, "id" | "technicianId">): string {
  return `${entry.id}:${entry.technicianId}`;
}

type DayBlockProps = {
  entry: CalendarEntry;
  now: number;
  /** Where the block's drawn extent starts on the timeline, in ms. Earlier parts are clipped. */
  originMs: number;
  pxPerMs: number;
  left: number;
  width: number;
  top: number;
  height: number;
  /** The block is being dragged, so the original fades. */
  dimmed: boolean;
  onOpen: (orderId: string) => void;
};

/**
 * A block in Day view. Started work fills the technician's own start to finish
 * over a dashed outline of the planned slot (A-62). Changeable blocks can be
 * dragged and have a resize edge on the right (A-60, Design.md 5.8).
 */
export function DayBlock({ entry, now, originMs, pxPerMs, left, width, top, height, dimmed, onOpen }: DayBlockProps) {
  const changeable = isChangeable(entry.status);
  const key = blockKey(entry);
  const extent = blockExtent(entry, now);
  const style = CATEGORY_STYLES[entry.category];
  const Icon = CATEGORY_ICONS[entry.category];
  const data: DragData = { kind: "block", entry, label: `${entry.orderCode}, ${entry.jobTitle}` };
  const { setNodeRef, attributes, listeners } = useDraggable({ id: `block:${key}`, data, disabled: !changeable });

  const fill = extent.actual ?? extent.planned;
  const layer = (start: number, end: number) => ({
    left: (start - originMs) * pxPerMs,
    width: Math.max(2, (end - start) * pxPerMs),
  });
  const open = () => onOpen(entry.id);
  const time = extent.actual
    ? `Actual ${formatTime(extent.actual.start)}–${extent.live ? "now" : formatTime(extent.actual.end)}`
    : timeRange(entry.scheduledStart, entry.scheduledEnd);

  return (
    <div
      ref={setNodeRef}
      {...(changeable ? attributes : {})}
      {...(changeable ? listeners : {})}
      role="button"
      tabIndex={0}
      aria-label={blockLabel(entry)}
      title={blockTitle(entry, extent)}
      onClick={open}
      onKeyDown={openOnEnter(open, changeable ? listeners : undefined)}
      style={{ left, width, top, height }}
      className={cn(
        "group/block absolute z-[1] overflow-hidden rounded-md outline-none transition-[opacity,box-shadow] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
        style.text,
        changeable ? "cursor-grab hover:shadow-[0_4px_10px_rgba(15,23,42,0.07)] active:cursor-grabbing" : "cursor-pointer",
        entry.confirmation === "pending" && "opacity-65",
        dimmed && "opacity-40",
      )}
    >
      {extent.actual && (
        <div
          aria-hidden="true"
          className={cn("absolute inset-y-0 rounded-md border-2 border-dashed bg-card/60", style.outline)}
          style={layer(extent.planned.start, extent.planned.end)}
        />
      )}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0 rounded-md border",
          style.fill,
          style.border,
          entry.confirmation === "pending" && "border-dashed",
          entry.confirmation === "decline_requested" && "border-2 border-destructive",
        )}
        style={layer(fill.start, fill.end)}
      />
      <div className="relative flex h-full min-w-0 flex-col justify-center gap-0.5 py-1.5 pr-3 pl-2">
        <p className="flex min-w-0 items-center gap-1.5 text-[13px] leading-tight font-semibold">
          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{entry.jobTitle}</span>
          <ConfirmationIcon entry={entry} />
          <LockIcon entry={entry} />
        </p>
        <p className="truncate text-xs leading-snug opacity-85">
          {entry.clientName} · {entry.clientAddress}
        </p>
        <p className="truncate text-xs leading-snug font-medium tabular-nums">{time}</p>
      </div>
      {changeable && <ResizeHandle entry={entry} />}
    </div>
  );
}

/** The right edge of a changeable block (A-60). Dragging it changes the duration in 15-minute steps. */
function ResizeHandle({ entry }: { entry: CalendarEntry }) {
  const data: DragData = { kind: "resize", entry, label: `the duration of ${entry.orderCode}` };
  const { setNodeRef, attributes, listeners } = useDraggable({ id: `resize:${blockKey(entry)}`, data });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`Change the duration of ${entry.orderCode}, now ${formatDuration(entry.estimatedMinutes * 60)}`}
      onClick={(event) => event.stopPropagation()}
      className="absolute inset-y-0 right-0 z-[2] flex w-2.5 cursor-ew-resize items-center justify-center outline-none focus-visible:bg-ring/30"
    >
      <span className="h-6 w-1 rounded-full bg-current opacity-0 transition-opacity duration-150 group-hover/block:opacity-40 group-focus-within/block:opacity-40" />
    </div>
  );
}

type WeekBlockProps = {
  entry: CalendarEntry;
  now: number;
  dimmed: boolean;
  onOpen: (orderId: string) => void;
};

/** A compact block in a Week cell: icon, title and time (A-67). */
export function WeekBlock({ entry, now, dimmed, onOpen }: WeekBlockProps) {
  const changeable = isChangeable(entry.status);
  const extent = blockExtent(entry, now);
  const style = CATEGORY_STYLES[entry.category];
  const Icon = CATEGORY_ICONS[entry.category];
  const data: DragData = { kind: "block", entry, label: `${entry.orderCode}, ${entry.jobTitle}` };
  const { setNodeRef, attributes, listeners } = useDraggable({
    id: `block:${blockKey(entry)}`,
    data,
    disabled: !changeable,
  });
  const open = () => onOpen(entry.id);
  const time = extent.actual
    ? `${formatTime(extent.actual.start)}–${extent.live ? "now" : formatTime(extent.actual.end)}`
    : timeRange(entry.scheduledStart, entry.scheduledEnd);

  return (
    <div
      ref={setNodeRef}
      {...(changeable ? attributes : {})}
      {...(changeable ? listeners : {})}
      role="button"
      tabIndex={0}
      aria-label={blockLabel(entry)}
      title={blockTitle(entry, extent)}
      onClick={open}
      onKeyDown={openOnEnter(open, changeable ? listeners : undefined)}
      className={cn(
        "flex min-w-0 flex-col gap-0.5 rounded-md border px-1.5 py-1 text-xs outline-none transition-[opacity,box-shadow] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
        style.fill,
        style.text,
        style.border,
        extent.actual && "border-dashed",
        changeable ? "cursor-grab hover:shadow-[0_4px_10px_rgba(15,23,42,0.07)]" : "cursor-pointer",
        entry.confirmation === "pending" && "border-dashed opacity-65",
        entry.confirmation === "decline_requested" && "border-2 border-destructive",
        dimmed && "opacity-40",
      )}
    >
      <span className="flex min-w-0 items-center gap-1 font-semibold">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{entry.jobTitle}</span>
        <ConfirmationIcon entry={entry} />
        <LockIcon entry={entry} />
      </span>
      <span className="truncate tabular-nums opacity-90">
        {extent.actual ? "Actual " : ""}
        {time}
      </span>
    </div>
  );
}

/** What follows the pointer while dragging: the category icon, title and duration. */
export function DragPreview({ order }: { order: OrderSummary }) {
  const style = CATEGORY_STYLES[order.category];
  const Icon = CATEGORY_ICONS[order.category];
  return (
    <div
      className={cn(
        "flex w-60 cursor-grabbing items-center gap-2 rounded-lg border px-2.5 py-2 text-xs shadow-[0_20px_35px_rgba(15,23,42,0.14)]",
        style.fill,
        style.text,
        style.border,
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate font-semibold">{order.jobTitle}</span>
      <span className="shrink-0 tabular-nums">{formatDuration(order.estimatedMinutes * 60)}</span>
    </div>
  );
}
