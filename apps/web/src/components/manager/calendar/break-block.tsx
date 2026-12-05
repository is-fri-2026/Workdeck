import { Coffee } from "lucide-react";
import type { CSSProperties } from "react";
import { breakSpan, type CalendarBreak } from "@/lib/calendar";
import { formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";

/*
 * A technician's break at its actual time, in the Break colors (MGR-15, A-10,
 * Design.md 2.4). An open break runs to now. Breaks only show, so nothing here
 * is interactive.
 */

function breakTime(entry: CalendarBreak, now: number): string {
  const span = breakSpan(entry, now);
  return `${formatTime(span.start)}–${entry.endedAt === null ? "now" : formatTime(span.end)}`;
}

/** A break placed on the Day timeline. */
export function BreakBlock({ entry, now, style }: { entry: CalendarBreak; now: number; style: CSSProperties }) {
  const time = breakTime(entry, now);
  return (
    <div
      title={`Break ${time}${entry.endedAt === null ? " (on break now)" : ""}`}
      style={style}
      className="absolute z-[1] flex min-w-0 flex-col justify-center gap-0.5 overflow-hidden rounded-md border border-category-break-foreground/25 bg-category-break px-2 py-1.5 text-category-break-foreground"
    >
      <p className="flex min-w-0 items-center gap-1.5 text-[13px] leading-tight font-semibold">
        <Coffee className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">Break</span>
      </p>
      <p className="truncate text-xs leading-snug font-medium tabular-nums">{time}</p>
    </div>
  );
}

/** A break as a compact line in a Week cell. */
export function BreakChip({ entry, now, className }: { entry: CalendarBreak; now: number; className?: string }) {
  const time = breakTime(entry, now);
  return (
    <div
      title={`Break ${time}`}
      className={cn(
        "flex min-w-0 items-center gap-1 rounded-md border border-category-break-foreground/25 bg-category-break px-1.5 py-1 text-xs text-category-break-foreground",
        className,
      )}
    >
      <Coffee className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="font-semibold">Break</span>
      <span className="ml-auto truncate tabular-nums">{time}</span>
    </div>
  );
}
