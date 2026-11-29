import { CircleAlert, Clock, Coffee, Lock } from "lucide-react";
import { ORDER_CATEGORIES, ORDER_CATEGORY_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { CATEGORY_ICONS } from "../order-badges";
import { CATEGORY_STYLES } from "./calendar-block";

/** What the colors, outlines and icons on the calendar mean (Design.md 2.4, A-62, A-63). */
export function CalendarLegend() {
  return (
    <div
      aria-label="Legend"
      role="group"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-4 py-3 text-xs text-muted-foreground"
    >
      {ORDER_CATEGORIES.map((category) => {
        const Icon = CATEGORY_ICONS[category];
        return (
          <span key={category} className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-md border",
                CATEGORY_STYLES[category].tile,
                CATEGORY_STYLES[category].border,
              )}
            >
              <Icon className="size-3" aria-hidden="true" />
            </span>
            {ORDER_CATEGORY_LABELS[category]}
          </span>
        );
      })}
      <span className="inline-flex items-center gap-1.5">
        <span className="flex size-5 items-center justify-center rounded-md border border-category-break-foreground/25 bg-category-break text-category-break-foreground">
          <Coffee className="size-3" aria-hidden="true" />
        </span>
        Break
      </span>

      <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />

      <span className="inline-flex items-center gap-1.5">
        <span className="h-3 w-5 rounded-sm border-2 border-dashed border-muted-foreground/50" aria-hidden="true" />
        Planned
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-3 w-5 rounded-sm bg-muted-foreground/40" aria-hidden="true" />
        Actual work
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="size-3.5" aria-hidden="true" />
        Pending (faded, dashed)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CircleAlert className="size-3.5 text-destructive" aria-hidden="true" />
        Decline requested (red border)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Lock className="size-3" aria-hidden="true" />
        Work started, locked
      </span>
    </div>
  );
}
