import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { isoWeekday } from "@/lib/ai/schedule";
import { entryDay, loadLevel, type CalendarEntry } from "@/lib/calendar";
import { pluralize } from "@/lib/labels";
import { formatDayLong, formatDuration, formatWeekdayShort } from "@/lib/time";
import { cn } from "@/lib/utils";
import { TECH_COLUMN_PX } from "./timeline-day";
import { TechnicianRowHeader, type TechnicianRow } from "./technician-row-header";

/*
 * Month view (A-67): technician rows by the days of the month. Read only. Each
 * cell shows the order count and scheduled hours, shaded by load as plain
 * steps (never a percentage, Design.md 5.5), and opens that day in Day view.
 */

const HEADER_PX = 52;
const DAY_MIN_REM = 4.5;

/** Load shades from the brand tint, written out so Tailwind can see them. */
const LOAD_CLASSES = ["", "bg-primary/5", "bg-primary/10", "bg-primary/20", "bg-primary/30"] as const;

type TimelineMonthProps = {
  days: string[];
  today: string;
  rows: TechnicianRow[];
  entries: CalendarEntry[];
  corner: ReactNode;
  empty: ReactNode;
  /** The link that opens a day in Day view, keeping the filters. */
  dayHref: (day: string) => string;
};

export function TimelineMonth({ days, today, rows, entries, corner, empty, dayHref }: TimelineMonthProps) {
  const totals = new Map<string, { count: number; minutes: number }>();
  for (const entry of entries) {
    const key = `${entry.technicianId}|${entryDay(entry)}`;
    const total = totals.get(key) ?? { count: 0, minutes: 0 };
    total.count += 1;
    total.minutes += entry.estimatedMinutes;
    totals.set(key, total);
  }
  const weekend = (day: string) => isoWeekday(day) >= 6;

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
              "sticky top-0 z-20 flex flex-col items-center justify-center border-b border-l border-border bg-card",
              weekend(day) && "bg-muted",
              day === today && "bg-brand-tint",
            )}
            style={{ height: HEADER_PX }}
          >
            <span className={cn("text-[11px] font-medium", day === today ? "text-primary" : "text-muted-foreground")}>
              {formatWeekdayShort(day)}
            </span>
            <span
              className={cn("text-sm font-semibold tabular-nums", day === today ? "text-primary" : "text-foreground")}
            >
              {Number(day.slice(8))}
            </span>
          </div>
        ))}

        {rows.map((row) => (
          <Fragment key={row.id}>
            <div className="sticky left-0 z-10 border-r border-b border-border bg-card">
              <TechnicianRowHeader row={row} />
            </div>
            {days.map((day) => {
              const total = totals.get(`${row.id}|${day}`) ?? { count: 0, minutes: 0 };
              const summary =
                total.count === 0
                  ? "no orders"
                  : `${pluralize(total.count, "order")}, ${formatDuration(total.minutes * 60)}`;
              return (
                <Link
                  key={day}
                  href={dayHref(day)}
                  scroll={false}
                  aria-label={`${row.name}, ${formatDayLong(day)}: ${summary}. Open in Day view.`}
                  className={cn(
                    "flex min-h-[6.75rem] flex-col items-center justify-center gap-0.5 border-b border-l border-border px-1 text-center outline-none transition-colors duration-150 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                    weekend(day) && total.count === 0 && "bg-muted/40",
                    LOAD_CLASSES[loadLevel(total.minutes)],
                    day === today && "ring-1 ring-primary/30 ring-inset",
                  )}
                >
                  {total.count > 0 && (
                    <>
                      <span className="text-sm font-semibold text-foreground tabular-nums">{total.count}</span>
                      <span className="text-[11px] leading-tight text-muted-foreground tabular-nums">
                        {formatDuration(total.minutes * 60)}
                      </span>
                    </>
                  )}
                </Link>
              );
            })}
          </Fragment>
        ))}
      </div>
      {rows.length === 0 && <div className="sticky left-0">{empty}</div>}
    </div>
  );
}
