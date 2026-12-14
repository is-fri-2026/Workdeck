"use client";

import { useDroppable } from "@dnd-kit/core";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { isoWeekday } from "@/lib/ai/schedule";
import {
  blockExtent,
  breakSpan,
  dayTimeline,
  layoutLanes,
  type CalendarBreak,
  type CalendarEntry,
} from "@/lib/calendar";
import { formatTime, zonedDateTimeToIso } from "@/lib/time";
import { cn } from "@/lib/utils";
import { BreakBlock } from "./break-block";
import { blockKey, DayBlock } from "./calendar-block";
import type { DropData, Ghost } from "./drag-types";
import { TechnicianRowHeader, type TechnicianRow } from "./technician-row-header";

/*
 * Day view (A-57, A-66): technicians as rows and the whole Ljubljana day as a
 * horizontal timeline. Positions come from real instants, so a daylight saving
 * day is 23 or 25 hours wide. The view opens on the working hours, and on today
 * with the now line at its left edge so the hours ahead are in view.
 */

export const TECH_COLUMN_PX = 248;
export const DEFAULT_SCALE = 96;
const HOUR_MS = 3_600_000;
const HEADER_PX = 52;
const LANE_PX = 68;
const LANE_GAP_PX = 6;
const ROW_PAD_PX = 10;
const ROW_MIN_PX = 108;
const MIN_BLOCK_PX = 28;
const MIN_SCALE = 64;
const MAX_SCALE = 180;
/** Room left of the now line on today, so its time badge clears the technician column. */
const NOW_INSET_PX = 24;

export type WorkHoursView = { days: number[]; start: string; end: string };

type TimelineDayProps = {
  date: string;
  today: string;
  now: number;
  rows: TechnicianRow[];
  entries: CalendarEntry[];
  breaks: CalendarBreak[];
  workHours: WorkHoursView;
  /** Pixels per hour, or null until the view has measured itself. */
  scale: number | null;
  onScaleChange: (scale: number) => void;
  ghost: Ghost | null;
  draggingKey: string | null;
  corner: ReactNode;
  empty: ReactNode;
  onOpenOrder: (orderId: string) => void;
};

export function TimelineDay({
  date,
  today,
  now,
  rows,
  entries,
  breaks,
  workHours,
  scale: measuredScale,
  onScaleChange,
  ghost,
  draggingKey,
  corner,
  empty,
  onOpenOrder,
}: TimelineDayProps) {
  const scale = measuredScale ?? DEFAULT_SCALE;
  const timeline = useMemo(() => dayTimeline(date), [date]);
  const pxPerMs = scale / HOUR_MS;
  const width = (timeline.end - timeline.start) * pxPerMs;
  const x = (ms: number) => (ms - timeline.start) * pxPerMs;

  const workStart = Date.parse(zonedDateTimeToIso(date, workHours.start));
  const workEnd = Date.parse(zonedDateTimeToIso(date, workHours.end));
  const workingDay = workHours.days.includes(isoWeekday(date));
  const isToday = date === today;
  const nowOnDay = now >= timeline.start && now < timeline.end;

  // Working hours fill the visible width (A-66). The rest of the day scrolls.
  const scrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const fit = () => {
      const available = element.clientWidth - TECH_COLUMN_PX;
      const hours = Math.max(1, (workEnd - workStart) / HOUR_MS);
      onScaleChange(Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.floor(available / hours))));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [workStart, workEnd, onScaleChange]);

  // Once per day shown, after measuring: open on the working hours, or today with the
  // now line at the left edge. Earlier hours stay one scroll back.
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    const element = scrollRef.current;
    if (!element || measuredScale === null || scrolledFor.current === date) return;
    scrolledFor.current = date;
    const toX = (ms: number) => (ms - timeline.start) * (measuredScale / HOUR_MS);
    const target = isToday && nowOnDay ? toX(now) - NOW_INSET_PX : toX(workStart);
    element.scrollLeft = Math.max(0, target);
  }, [date, measuredScale, timeline.start, workStart, isToday, nowOnDay, now]);

  return (
    <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto overscroll-contain">
      <div
        className="relative grid"
        style={{ gridTemplateColumns: `${TECH_COLUMN_PX}px ${width}px`, width: TECH_COLUMN_PX + width }}
      >
        <div
          className="sticky top-0 left-0 z-30 border-r border-b border-border bg-card"
          style={{ height: HEADER_PX }}
        >
          {corner}
        </div>
        <div className="sticky top-0 z-20 border-b border-border bg-card" style={{ height: HEADER_PX }} aria-hidden="true">
          {timeline.hours.map((hour, index) => (
            <span
              key={`${hour.at}-${index}`}
              className={cn(
                "absolute bottom-0 flex h-full items-center border-l border-border pl-2 text-xs font-medium tabular-nums",
                hour.at >= workStart && hour.at < workEnd ? "text-foreground" : "text-subtle-foreground",
              )}
              style={{ left: x(hour.at) }}
            >
              {hour.label}
            </span>
          ))}
          {isToday && nowOnDay && (
            <span
              className="absolute bottom-1.5 -translate-x-1/2 rounded-md bg-destructive px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums"
              style={{ left: x(now) }}
            >
              {formatTime(now)}
            </span>
          )}
        </div>

        {rows.map((row) => (
          <DayRow
            key={row.id}
            row={row}
            entries={entries}
            breaks={breaks}
            now={now}
            timeline={timeline}
            pxPerMs={pxPerMs}
            scale={scale}
            width={width}
            workStart={workingDay ? workStart : null}
            workEnd={workingDay ? workEnd : null}
            ghost={ghost && ghost.technicianIds.includes(row.id) ? ghost : null}
            draggingKey={draggingKey}
            onOpenOrder={onOpenOrder}
          />
        ))}

        {isToday && nowOnDay && rows.length > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 z-[5] w-0.5 -translate-x-1/2 bg-destructive"
            style={{ left: TECH_COLUMN_PX + x(now), top: HEADER_PX }}
          />
        )}
      </div>
      {rows.length === 0 && <div className="sticky left-0">{empty}</div>}
    </div>
  );
}

type DayRowProps = {
  row: TechnicianRow;
  entries: CalendarEntry[];
  breaks: CalendarBreak[];
  now: number;
  timeline: { start: number; end: number };
  pxPerMs: number;
  scale: number;
  width: number;
  /** Working hours of the day, or null on a day off. */
  workStart: number | null;
  workEnd: number | null;
  ghost: Ghost | null;
  draggingKey: string | null;
  onOpenOrder: (orderId: string) => void;
};

function DayRow({
  row,
  entries,
  breaks,
  now,
  timeline,
  pxPerMs,
  scale,
  width,
  workStart,
  workEnd,
  ghost,
  draggingKey,
  onOpenOrder,
}: DayRowProps) {
  const data: DropData = { kind: "row", technicianId: row.id, label: row.name };
  const { setNodeRef, isOver } = useDroppable({ id: `row:${row.id}`, data });
  const x = (ms: number) => (ms - timeline.start) * pxPerMs;
  const minMs = MIN_BLOCK_PX / pxPerMs;
  const clip = (start: number, end: number) => {
    const from = Math.max(start, timeline.start);
    const to = Math.min(end, timeline.end);
    return { start: from, end: Math.max(to, from + minMs) };
  };

  // Blocks and breaks share the lanes, so a break during work sits below that block.
  const items = [
    ...entries
      .filter((entry) => entry.technicianId === row.id)
      .map((entry) => {
        const { outer } = blockExtent(entry, now);
        return { key: `order:${blockKey(entry)}`, ...clip(outer.start, outer.end), entry, pause: null };
      }),
    ...breaks
      .filter((pause) => pause.technicianId === row.id)
      .map((pause) => {
        const raw = breakSpan(pause, now);
        return { key: `break:${pause.id}`, ...clip(raw.start, raw.end), entry: null, pause };
      }),
  ].filter((item) => item.start < timeline.end && item.end > timeline.start);

  const { lanes, count } = layoutLanes(items);
  const height = Math.max(ROW_MIN_PX, ROW_PAD_PX * 2 + count * LANE_PX + (count - 1) * LANE_GAP_PX);
  const laneTop = (lane: number) => ROW_PAD_PX + lane * (LANE_PX + LANE_GAP_PX);
  const pastWidth = Math.min(width, Math.max(0, x(now)));

  return (
    <Fragment>
      <div className="sticky left-0 z-10 border-r border-b border-border bg-card" style={{ height }}>
        <TechnicianRowHeader row={row} />
      </div>
      <div
        ref={setNodeRef}
        data-day-row={row.id}
        role="group"
        aria-label={`${row.name}'s schedule`}
        className={cn("relative border-b border-border transition-colors duration-150", isOver && "bg-brand-tint/70")}
        style={{
          height,
          backgroundImage: "linear-gradient(to right, var(--border) 1px, transparent 1px)",
          backgroundSize: `${scale}px 100%`,
        }}
      >
        {workStart === null || workEnd === null ? (
          <div aria-hidden="true" className="absolute inset-0 bg-muted/50" />
        ) : (
          <>
            <div aria-hidden="true" className="absolute inset-y-0 left-0 bg-muted/50" style={{ width: x(workStart) }} />
            <div
              aria-hidden="true"
              className="absolute inset-y-0 right-0 bg-muted/50"
              style={{ width: Math.max(0, width - x(workEnd)) }}
            />
          </>
        )}
        {/* Past time is shaded for orientation only. Drops into the past are allowed (A-61). */}
        {pastWidth > 0 && (
          <div aria-hidden="true" className="absolute inset-y-0 left-0 bg-foreground/[0.03]" style={{ width: pastWidth }} />
        )}

        {items.map((item) => {
          const lane = lanes.get(item.key) ?? 0;
          const left = x(item.start);
          const itemWidth = (item.end - item.start) * pxPerMs;
          if (item.entry) {
            return (
              <DayBlock
                key={item.key}
                entry={item.entry}
                now={now}
                originMs={item.start}
                pxPerMs={pxPerMs}
                left={left}
                width={itemWidth}
                top={laneTop(lane)}
                height={LANE_PX}
                dimmed={draggingKey === blockKey(item.entry)}
                onOpen={onOpenOrder}
              />
            );
          }
          return (
            item.pause && (
              <BreakBlock
                key={item.key}
                entry={item.pause}
                now={now}
                style={{ left, width: itemWidth, top: laneTop(lane), height: LANE_PX }}
              />
            )
          );
        })}

        {ghost && <GhostBlock ghost={ghost} x={x} pxPerMs={pxPerMs} height={height} />}
      </div>
    </Fragment>
  );
}

/** Where the block will land: a dashed brand outline with the new time. */
function GhostBlock({
  ghost,
  x,
  pxPerMs,
  height,
}: {
  ghost: Ghost;
  x: (ms: number) => number;
  pxPerMs: number;
  height: number;
}) {
  const start = Date.parse(ghost.start);
  const end = start + ghost.minutes * 60_000;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-[4] flex items-start rounded-md border-2 border-dashed border-primary bg-brand-tint/80 px-2 py-1.5 text-xs font-semibold text-primary tabular-nums"
      style={{ left: x(start), width: Math.max(MIN_BLOCK_PX, (end - start) * pxPerMs), top: 4, height: height - 8 }}
    >
      <span className="truncate">
        {formatTime(start)}–{formatTime(end)}
      </span>
    </div>
  );
}
