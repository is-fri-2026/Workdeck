import type { CalendarEntry, OrderSummary, Schedule } from "@/lib/calendar";

/** What is being dragged. `label` is read out by the drag announcements. */
export type DragData =
  | { kind: "card"; order: OrderSummary; label: string }
  | { kind: "block"; entry: CalendarEntry; label: string }
  | { kind: "resize"; entry: CalendarEntry; label: string };

/** Where it can land (A-58): a Day row, a Week day cell, or the unassigned panel. */
export type DropData =
  | { kind: "row"; technicianId: string; label: string }
  | { kind: "cell"; technicianId: string; day: string; label: string }
  | { kind: "unassigned"; label: string };

export type ChangeKind = "assign" | "move" | "reassign" | "resize" | "unassign";

/** A change waiting for confirmation in a popover (A-59, A-60). */
export type PendingChange = {
  kind: ChangeKind;
  order: OrderSummary;
  previous: Schedule;
  next: Schedule;
  /** The technician whose block was dragged, for move, reassign and unassign. */
  draggedTechnicianId?: string;
  /** The drop point in viewport coordinates, where the popover opens. */
  anchor: { x: number; y: number };
};

/** A dashed preview of where a block will land in Day view. */
export type Ghost = Schedule;
