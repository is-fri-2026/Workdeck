"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { checkScheduleConflicts, type ScheduleConflict } from "@/app/(manager)/orders/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatDate, formatTime } from "@/lib/time";
import type { PickerTechnician } from "./technician-picker";

const CHECK_DELAY_MS = 400;

type ScheduleConflictAlertProps = {
  technicians: PickerTechnician[];
  technicianIds: string[];
  date: string;
  time: string;
  minutes: number;
  /** The order being edited. It is left out of the check. */
  excludeOrderId?: string;
};

/**
 * Names accepted, open orders that overlap the appointment. It is a warning
 * only, so it never blocks Create order (MGR-7, AC-12, Design.md 5.8).
 */
export function ScheduleConflictAlert({
  technicians,
  technicianIds,
  date,
  time,
  minutes,
  excludeOrderId,
}: ScheduleConflictAlertProps) {
  const [conflicts, setConflicts] = useState<ScheduleConflict[]>([]);
  const key = `${technicianIds.join(",")}|${date}|${time}|${minutes}|${excludeOrderId ?? ""}`;

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (technicianIds.length === 0 || !date || !time) {
        setConflicts([]);
        return;
      }
      try {
        const result = await checkScheduleConflicts({ technicianIds, date, time, minutes, excludeOrderId });
        if (!cancelled) setConflicts(result.ok ? result.data : []);
      } catch {
        // The check is advisory. If it fails, the form works without a warning.
        if (!cancelled) setConflicts([]);
      }
    }, CHECK_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // `key` summarizes every input of the check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (conflicts.length === 0) return null;

  const names = new Map(technicians.map((technician) => [technician.id, technician.name]));

  return (
    <Alert
      role="status"
      className="border-status-waiting-foreground/30 bg-status-waiting px-3 py-2.5 text-status-waiting-foreground"
    >
      <TriangleAlert />
      <AlertTitle>Possible schedule overlap</AlertTitle>
      <AlertDescription className="text-status-waiting-foreground">
        <ul className="mt-1 flex flex-col gap-1">
          {conflicts.map((conflict) => (
            <li key={`${conflict.technician_id}-${conflict.work_order_id}`} className="tabular-nums">
              {names.get(conflict.technician_id) ?? "A technician"} already has{" "}
              <span className="font-semibold">{conflict.order_code}</span> ({conflict.job_title}) on{" "}
              {formatDate(conflict.scheduled_start)}, {formatTime(conflict.scheduled_start)}–
              {formatTime(conflict.scheduled_end)}.
            </li>
          ))}
        </ul>
        <p className="mt-1.5">You can still {excludeOrderId ? "save" : "create"} the order.</p>
      </AlertDescription>
    </Alert>
  );
}
