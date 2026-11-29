import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/admin/button-link";
import { Button } from "@/components/ui/button";
import {
  CALENDAR_VIEW_LABELS,
  CALENDAR_VIEWS,
  calendarLabel,
  calendarRange,
  shiftCalendarDate,
  type CalendarView,
} from "@/lib/calendar";
import { cn } from "@/lib/utils";

type CalendarToolbarProps = {
  view: CalendarView;
  /** "yyyy-MM-dd" */
  date: string;
  today: string;
  /** Filters and the open order, kept on every link (A-57). */
  keep?: Record<string, string | undefined>;
};

export function calendarHref(values: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `/calendar?${query}` : "/calendar";
}

/** Previous, the date label, Next, the Day/Week/Month switch and Today. Every control is a link. */
export function CalendarToolbar({ view, date, today, keep = {} }: CalendarToolbarProps) {
  const href = (values: { view?: CalendarView; date?: string }) =>
    calendarHref({ ...keep, view: values.view ?? view, date: values.date ?? date });
  const showsToday = calendarRange(view, date).days.includes(today);
  const unit = CALENDAR_VIEW_LABELS[view].toLowerCase();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        <ButtonLink
          href={href({ date: shiftCalendarDate(view, date, -1) })}
          scroll={false}
          variant="ghost"
          size="icon"
          aria-label={`Previous ${unit}`}
        >
          <ChevronLeft aria-hidden="true" />
        </ButtonLink>
        <p
          className="min-w-52 px-2 text-center text-sm font-semibold text-foreground tabular-nums"
          aria-live="polite"
        >
          {calendarLabel(view, date)}
        </p>
        <ButtonLink
          href={href({ date: shiftCalendarDate(view, date, 1) })}
          scroll={false}
          variant="ghost"
          size="icon"
          aria-label={`Next ${unit}`}
        >
          <ChevronRight aria-hidden="true" />
        </ButtonLink>
      </div>

      <nav
        aria-label="Calendar view"
        className="flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
      >
        {CALENDAR_VIEWS.map((option) => {
          const active = option === view;
          return (
            <Link
              key={option}
              href={href({ view: option })}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex h-8 items-center rounded-md px-3.5 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "bg-primary text-primary-foreground hover:bg-brand-hover"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {CALENDAR_VIEW_LABELS[option]}
            </Link>
          );
        })}
      </nav>

      {showsToday ? (
        <Button variant="outline" className="h-10 bg-card px-4" disabled>
          Today
        </Button>
      ) : (
        <ButtonLink href={href({ date: today })} scroll={false} variant="outline" className="h-10 bg-card px-4">
          Today
        </ButtonLink>
      )}
    </div>
  );
}
