"use client";

import { CalendarClock, ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle } from "@/components/ui/popover";
import { conflictsAt, type BusyRow } from "@/lib/ai/schedule";
import { busyRows, type CalendarEntry } from "@/lib/calendar";
import { formatTime, todayString } from "@/lib/time";
import { cn } from "@/lib/utils";
import { ScheduleConflictAlert } from "../schedule-conflict-alert";
import type { PickerTechnician } from "../technician-picker";
import type { PendingChange } from "./drag-types";
import { NotifiedNote, pointAnchor, slotText } from "./move-confirm-popover";

/*
 * The confirmation for a drop from the unassigned list (A-59): the order and
 * the new slot, the dropped technician already ticked, Add technicians with
 * free or busy for that slot (A-49), the MGR-7 warning, then Cancel or Assign.
 * Free or busy uses the entries already loaded for the visible range.
 */

type AssignPopoverProps = {
  change: PendingChange;
  technicians: PickerTechnician[];
  entries: CalendarEntry[];
  saving: boolean;
  onCancel: () => void;
  onConfirm: (technicianIds: string[]) => void;
};

export function AssignPopover({ change, technicians, entries, saving, onCancel, onConfirm }: AssignPopoverProps) {
  const { order, next } = change;
  const dropped = next.technicianIds[0];
  const [selected, setSelected] = useState<string[]>(next.technicianIds);
  const [showOthers, setShowOthers] = useState(false);
  const busy = useMemo(() => busyRows(entries, order.id), [entries, order.id]);

  // A-49: busy when the slot overlaps any open order of the technician, whatever the confirmation.
  const conflictsOf = (id: string) => conflictsAt(busy, id, next.start, next.minutes);
  const others = technicians.filter((technician) => technician.id !== dropped);
  const droppedTechnician = technicians.find((technician) => technician.id === dropped);
  const extra = selected.filter((id) => id !== dropped).length;

  function toggle(id: string, checked: boolean) {
    setSelected((current) => (checked ? [...current.filter((item) => item !== id), id] : current.filter((item) => item !== id)));
  }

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
            Assign <span className="tabular-nums">{order.orderCode}</span>
          </PopoverTitle>
          <PopoverDescription className="truncate">
            {order.jobTitle} · {order.clientName}, {order.clientAddress}
          </PopoverDescription>
        </PopoverHeader>

        <p className="flex items-center gap-2 rounded-md bg-brand-tint px-2.5 py-2 text-sm font-medium text-foreground tabular-nums">
          <CalendarClock className="size-4 shrink-0 text-primary" aria-hidden="true" />
          {slotText(next)}
        </p>

        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-xs font-medium text-muted-foreground">Technicians</legend>
          {droppedTechnician && (
            <TechnicianOption
              technician={droppedTechnician}
              checked={selected.includes(droppedTechnician.id)}
              conflicts={conflictsOf(droppedTechnician.id)}
              onChange={(checked) => toggle(droppedTechnician.id, checked)}
            />
          )}
          {others.length > 0 && (
            <button
              type="button"
              aria-expanded={showOthers}
              onClick={() => setShowOthers((open) => !open)}
              className="flex h-8 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium text-primary outline-none hover:bg-brand-tint focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ChevronDown
                className={cn("size-4 transition-transform duration-150", showOthers && "rotate-180")}
                aria-hidden="true"
              />
              Add technicians{extra > 0 ? ` (${extra} added)` : ""}
            </button>
          )}
          {showOthers && (
            <div className="flex max-h-44 flex-col gap-0.5 overflow-y-auto rounded-md border border-border p-1">
              {others.map((technician) => (
                <TechnicianOption
                  key={technician.id}
                  technician={technician}
                  checked={selected.includes(technician.id)}
                  conflicts={conflictsOf(technician.id)}
                  onChange={(checked) => toggle(technician.id, checked)}
                />
              ))}
            </div>
          )}
        </fieldset>

        <ScheduleConflictAlert
          technicians={technicians}
          technicianIds={selected}
          date={todayString(new Date(next.start))}
          time={formatTime(next.start)}
          minutes={next.minutes}
          excludeOrderId={order.id}
        />

        <NotifiedNote added={selected} edited={[]} technicians={technicians} />

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" className="h-9 bg-card px-3" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 px-4 font-semibold hover:bg-brand-hover"
            disabled={selected.length === 0 || saving}
            onClick={() => onConfirm(selected)}
          >
            Assign
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function TechnicianOption({
  technician,
  checked,
  conflicts,
  onChange,
}: {
  technician: PickerTechnician;
  checked: boolean;
  conflicts: BusyRow[];
  onChange: (checked: boolean) => void;
}) {
  const busy = conflicts.length > 0;
  const detail = conflicts.map((row) => `${row.order_code} ${formatTime(row.start)}–${formatTime(row.end)}`).join(", ");
  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted">
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">{technician.name}</span>
      <span
        title={busy ? `Busy: ${detail}` : "Free for this slot"}
        className={cn(
          "inline-flex h-5 shrink-0 items-center rounded-md px-1.5 text-[11px] font-semibold",
          busy ? "bg-status-waiting text-status-waiting-foreground" : "bg-status-completed text-status-completed-foreground",
        )}
      >
        {busy ? "Busy" : "Free"}
        {busy && <span className="sr-only">: {detail}</span>}
      </span>
    </label>
  );
}
