"use client";

import { ArrowRight, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle } from "@/components/ui/popover";
import { changeEffects, type Schedule } from "@/lib/calendar";
import { formatDayLong, formatDuration, formatTime, todayString } from "@/lib/time";
import { ScheduleConflictAlert } from "../schedule-conflict-alert";
import type { PickerTechnician } from "../technician-picker";
import type { ChangeKind, PendingChange } from "./drag-types";

/*
 * The confirmation for a change to an existing block (A-60): move, reassign,
 * resize or unassign. It names who will be notified, following
 * `schedule_work_order` (docs/DB.md 8.2), and shows the MGR-7 overlap warning.
 */

/** A point in the viewport as a popover anchor, so the popover opens where the block was dropped. */
export function pointAnchor({ x, y }: { x: number; y: number }) {
  return { getBoundingClientRect: () => DOMRect.fromRect({ x, y, width: 0, height: 0 }) };
}

/** "Friday, 27 Nov, 10:00–12:00 (2 h)" */
export function slotText(schedule: Pick<Schedule, "start" | "minutes">): string {
  const start = Date.parse(schedule.start);
  const end = start + schedule.minutes * 60_000;
  return `${formatDayLong(todayString(new Date(start)))}, ${formatTime(start)}–${formatTime(end)} (${formatDuration(schedule.minutes * 60)})`;
}

export function namesOf(ids: string[], technicians: PickerTechnician[]): string {
  const names = new Map(technicians.map((technician) => [technician.id, technician.name]));
  return ids.map((id) => names.get(id) ?? "A technician").join(", ");
}

/** Who gets which notification, in plain words. */
export function NotifiedNote({
  added,
  edited,
  technicians,
}: {
  added: string[];
  edited: string[];
  technicians: PickerTechnician[];
}) {
  return (
    <div className="flex items-start gap-2 rounded-md bg-muted/70 px-2.5 py-2 text-xs text-muted-foreground">
      <BellRing className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      {added.length === 0 && edited.length === 0 ? (
        <p>Nobody is notified.</p>
      ) : (
        <div className="flex flex-col gap-0.5">
          {edited.length > 0 && (
            <p>
              <span className="font-medium text-foreground">{namesOf(edited, technicians)}</span> get &ldquo;Work order
              updated&rdquo;.
            </p>
          )}
          {added.length > 0 && (
            <p>
              <span className="font-medium text-foreground">{namesOf(added, technicians)}</span> get &ldquo;New work
              order&rdquo;.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const TITLES: Record<Exclude<ChangeKind, "assign">, string> = {
  move: "Move",
  reassign: "Change the technician of",
  resize: "Change the duration of",
  unassign: "Unassign",
};

const CONFIRM_LABELS: Record<Exclude<ChangeKind, "assign">, string> = {
  move: "Move",
  reassign: "Reassign",
  resize: "Save duration",
  unassign: "Unassign",
};

type MoveConfirmPopoverProps = {
  change: PendingChange;
  technicians: PickerTechnician[];
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function MoveConfirmPopover({ change, technicians, saving, onCancel, onConfirm }: MoveConfirmPopoverProps) {
  const kind = change.kind === "assign" ? "move" : change.kind;
  const effects = changeEffects(change.previous, change.next);
  const { order, previous, next } = change;
  const nobodyLeft = next.technicianIds.length === 0;

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <PopoverContent
        anchor={pointAnchor(change.anchor)}
        side="bottom"
        align="start"
        sideOffset={8}
        className="w-[22rem] gap-3 p-4"
      >
        <PopoverHeader>
          <PopoverTitle className="text-[15px] font-semibold">
            {TITLES[kind]} <span className="tabular-nums">{order.orderCode}</span>?
          </PopoverTitle>
          <PopoverDescription className="truncate">
            {order.jobTitle} · {order.clientName}
          </PopoverDescription>
        </PopoverHeader>

        <dl className="flex flex-col gap-2 text-sm">
          {effects.timeChanged && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs font-medium text-muted-foreground">When</dt>
              <dd className="tabular-nums text-muted-foreground line-through decoration-muted-foreground/60">
                {slotText(previous)}
              </dd>
              <dd className="flex items-center gap-1.5 font-medium text-foreground tabular-nums">
                <ArrowRight className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                {slotText(next)}
              </dd>
            </div>
          )}
          {(effects.added.length > 0 || effects.removed.length > 0) && (
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs font-medium text-muted-foreground">Technician</dt>
              {effects.removed.length > 0 && (
                <dd className="text-muted-foreground line-through decoration-muted-foreground/60">
                  {namesOf(effects.removed, technicians)}
                </dd>
              )}
              {effects.added.length > 0 && (
                <dd className="flex items-center gap-1.5 font-medium text-foreground">
                  <ArrowRight className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  {namesOf(effects.added, technicians)}
                </dd>
              )}
            </div>
          )}
        </dl>

        {kind === "reassign" && (
          <p className="text-xs text-muted-foreground">
            The new technician starts as Pending, so the order returns to Waiting until they accept.
          </p>
        )}
        {kind === "unassign" && (
          <p className="text-xs text-muted-foreground">
            {nobodyLeft
              ? "Nobody is left, so the order returns to New and back to the unassigned list."
              : `${namesOf(effects.staying, technicians)} stay on the order.`}
          </p>
        )}
        {effects.removed.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {namesOf(effects.removed, technicians)} {effects.removed.length === 1 ? "is" : "are"} removed and not
            notified.
          </p>
        )}

        <NotifiedNote
          added={effects.added}
          edited={effects.timeChanged ? effects.staying : []}
          technicians={technicians}
        />

        {kind !== "unassign" && (
          <ScheduleConflictAlert
            technicians={technicians}
            technicianIds={next.technicianIds}
            date={todayString(new Date(next.start))}
            time={formatTime(next.start)}
            minutes={next.minutes}
            excludeOrderId={order.id}
          />
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" className="h-9 bg-card px-3" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" className="h-9 px-4 font-semibold hover:bg-brand-hover" disabled={saving} onClick={onConfirm}>
            {CONFIRM_LABELS[kind]}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
