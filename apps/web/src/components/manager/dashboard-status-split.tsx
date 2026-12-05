import type { OrderStatus } from "@/lib/labels";
import { cn } from "@/lib/utils";

export type StatusPart = {
  status: OrderStatus;
  label: string;
  count: number;
};

type DashboardStatusSplitProps = {
  parts: StatusPart[];
  /** What the rows split, for assistive technology. */
  label: string;
  /** A text color class. The bars are drawn in this color. */
  colorClassName: string;
};

/**
 * The orders a card counts right now, one row per status (A-43): the status,
 * a bar for its share of the card's total, and the count. Each row carries its
 * label, so the bars share one accent color and need no legend.
 */
export function DashboardStatusSplit({ parts, label, colorClassName }: DashboardStatusSplitProps) {
  const total = parts.reduce((sum, part) => sum + part.count, 0);

  return (
    <ul aria-label={label} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
      {parts.map((part) => (
        <li key={part.status} className="col-span-3 grid grid-cols-subgrid items-center text-xs">
          <span className="text-muted-foreground">{part.label}</span>
          <span className={cn("h-1.5 overflow-hidden rounded-full bg-current/15", colorClassName)} aria-hidden="true">
            <span
              className="block h-full rounded-full bg-current"
              style={{
                width: total === 0 ? 0 : `${(part.count / total) * 100}%`,
                minWidth: part.count > 0 ? "0.375rem" : 0,
              }}
            />
          </span>
          <span className="text-right font-medium text-foreground tabular-nums">{part.count}</span>
        </li>
      ))}
    </ul>
  );
}
