"use client";

import { useDroppable } from "@dnd-kit/core";
import { Fragment, useMemo, type ReactNode } from "react";
import { breakSpan, entryDay, type CalendarBreak, type CalendarEntry } from "@/lib/calendar";
import { formatDayLong, formatWeekdayShort, todayString } from "@/lib/time";
import { cn } from "@/lib/utils";
import { BreakChip } from "./break-block";
import { blockKey, WeekBlock } from "./calendar-block";
import type { DropData } from "./drag-types";
import { TECH_COLUMN_PX } from "./timeline-day";
import { TechnicianRowHeader, type TechnicianRow } from "./technician-row-header";

/*
 * Week view (A-67): technician rows by Monday-to-Sunday columns. Each
 * technician-and-day cell is a drop target that sets the technician and the
 * date, and the order keeps its Ljubljana clock time (A-58).
 */

const HEADER_PX = 52;
const DAY_MIN_REM = 9.5;

type CellItems = { entries: CalendarEntry[]; breaks: CalendarBreak[] };

type TimelineWeekProps = {
  days: string[];
  today: string;
  now: number;
  rows: TechnicianRow[];
  entries: CalendarEntry[];
  breaks: CalendarBreak[];
  draggingKey: string | null;
  corner: ReactNode;
  empty: ReactNode;
  onOpenOrder: (orderId: string) => void;
};

export function TimelineWeek({
  days,
  today,
  now,
  rows,
  entries,
  breaks,
  draggingKey,
  corner,
  empty,
  onOpenOrder,
}: TimelineWeekProps) {
  // Blocks sit on the day they start: the actual start once work has begun (A-69).
  const cells = useMemo(() => {
    const map = new Map<string, CellItems>();
    const cell = (technicianId: string, day: string) => {
      const key = `${technicianId}|${day}`;
      let items = map.get(key);
      if (!items) {
        items = { entries: [], breaks: [] };
        map.set(key, items);
      }
      return items;
    };
    for (const entry of entries) cell(entry.technicianId, entryDay(entry)).entries.push(entry);
    for (const pause of breaks) cell(pause.technicianId, todayString(new Date(pause.startedAt))).breaks.push(pause);
    return map;
  }, [entries, breaks]);

  return (
    <div className="relative min-h-0 flex-1 overflow-auto overscroll-contain">
      <div
        className="grid w-full"
        style={{
          gridTemplateColumns: `${TECH_COLUMN_PX}px repeat(${days.length}, minmax(${DAY_MIN_REM}rem, 1fr))`,
          minWidth: `calc(${TECH_COLUMN_PX}px + ${days.length * DAY_MIN_REM}rem)`,
        }}
      >
        <div
          className="sticky top-0 left-0 z-30 border-r border-b border-border bg-card"
          style={{ height: HEADER_PX }}
        >
          {corner}
        </div>
        {days.map((day) => (
          <div
            key={day}
            className={cn(
              "sticky top-0 z-20 flex flex-col justify-center border-b border-l border-border bg-card px-2.5",
              day === today && "bg-brand-tint",
            )}
            style={{ height: HEADER_PX }}
          >
            <span className={cn("text-xs font-medium", day === today ? "text-primary" : "text-muted-foreground")}>
              {formatWeekdayShort(day)}
            </span>
            <span
              className={cn("text-sm font-semibold tabular-nums", day === today ? "text-primary" : "text-foreground")}
            >
              {formatDayLong(day).replace(/^\w+, /, "")}
            </span>
          </div>
        ))}

        {rows.map((row) => (
          <Fragment key={row.id}>
            <div className="sticky left-0 z-10 border-r border-b border-border bg-card">
              <TechnicianRowHeader row={row} />
            </div>
            {days.map((day) => (
              <WeekCell
                key={day}
                row={row}
                day={day}
                isToday={day === today}
                items={cells.get(`${row.id}|${day}`)}
                now={now}
                draggingKey={draggingKey}
                onOpenOrder={onOpenOrder}
              />
            ))}
          </Fragment>
        ))}
      </div>
      {rows.length === 0 && <div className="sticky left-0">{empty}</div>}
    </div>
  );
}

function WeekCell({
  row,
  day,
  isToday,
  items,
  now,
  draggingKey,
  onOpenOrder,
}: {
  row: TechnicianRow;
  day: string;
  isToday: boolean;
  items: CellItems | undefined;
  now: number;
  draggingKey: string | null;
  onOpenOrder: (orderId: string) => void;
}) {
  const label = `${row.name}, ${formatDayLong(day)}`;
  const data: DropData = { kind: "cell", technicianId: row.id, day, label };
  const { setNodeRef, isOver } = useDroppable({ id: `cell:${row.id}:${day}`, data });

  const list = [
    ...(items?.entries ?? []).map((entry) => ({
      key: `order:${blockKey(entry)}`,
      at: Date.parse(entry.startedAt ?? entry.scheduledStart),
      entry,
      pause: null,
    })),
    ...(items?.breaks ?? []).map((pause) => ({
      key: `break:${pause.id}`,
      at: breakSpan(pause, now).start,
      entry: null,
      pause,
    })),
  ].sort((a, b) => a.at - b.at);

  return (
    <div
      ref={setNodeRef}
      role="group"
      aria-label={label}
      className={cn(
        "flex min-h-[6.75rem] min-w-0 flex-col gap-1 border-b border-l border-border p-1.5 transition-colors duration-150",
        isToday && "bg-brand-tint/40",
        isOver && "bg-brand-tint ring-2 ring-primary/40 ring-inset",
      )}
    >
      {list.map((item) =>
        item.entry ? (
          <WeekBlock
            key={item.key}
            entry={item.entry}
            now={now}
            dimmed={draggingKey === blockKey(item.entry)}
            onOpen={onOpenOrder}
          />
        ) : (
          item.pause && <BreakChip key={item.key} entry={item.pause} now={now} />
        ),
      )}
    </div>
  );
}
