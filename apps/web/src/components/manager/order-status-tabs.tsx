import Link from "next/link";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/labels";
import { cn } from "@/lib/utils";

type OrderStatusTabsProps = {
  /** The orders per status for the current search and date range. */
  counts: Partial<Record<OrderStatus, number>>;
  active: OrderStatus | undefined;
  /** The parameters every link keeps: q, from, to and order. */
  keep: Record<string, string>;
};

/**
 * Status filters as links styled like tabs. Each one loads a new list, so they
 * are links and not ARIA tabs. Choosing one starts again at page 1.
 */
export function OrderStatusTabs({ counts, active, keep }: OrderStatusTabsProps) {
  const total = ORDER_STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0);

  function href(status: OrderStatus | undefined) {
    const params = new URLSearchParams(keep);
    if (status) params.set("status", status);
    const query = params.toString();
    return query ? `/orders?${query}` : "/orders";
  }

  const items: { status: OrderStatus | undefined; label: string; count: number }[] = [
    { status: undefined, label: "All", count: total },
    ...ORDER_STATUSES.map((status) => ({
      status,
      label: ORDER_STATUS_LABELS[status],
      count: counts[status] ?? 0,
    })),
  ];

  return (
    <nav aria-label="Filter by status" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex min-w-max items-center gap-1 border-b border-border">
        {items.map((item) => {
          const selected = item.status === active;
          return (
            <li key={item.status ?? "all"}>
              <Link
                href={href(item.status)}
                aria-current={selected ? "page" : undefined}
                scroll={false}
                className={cn(
                  "-mb-px flex h-10 items-center gap-2 rounded-t-md border-b-2 px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  selected
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
                <span
                  className={cn(
                    "rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                    selected ? "bg-brand-tint text-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  {item.count}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
