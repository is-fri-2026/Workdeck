import Link from "next/link";
import {
  ORDER_STATUSES,
  ORDER_STATUS_GROUPS,
  ORDER_STATUS_GROUP_LABELS,
  ORDER_STATUS_GROUP_NAMES,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type OrderStatusGroup,
} from "@/lib/labels";
import { cn } from "@/lib/utils";

type StatusFilter = OrderStatus | OrderStatusGroup;

type OrderStatusTabsProps = {
  /** The orders per status for the current search, priority and date filters. */
  counts: Partial<Record<OrderStatus, number>>;
  active: StatusFilter | undefined;
  /** The parameters every link keeps, such as q, priority, from, to, finished and order. */
  keep: Record<string, string>;
};

type Item = { status: StatusFilter | undefined; label: string; count: number; title?: string };

/**
 * Status filters as links styled like tabs. Each one loads a new list, so they
 * are links and not ARIA tabs. Choosing one starts again at page 1. All and
 * the Open and Active groups (A-44) come first, then the single statuses.
 */
export function OrderStatusTabs({ counts, active, keep }: OrderStatusTabsProps) {
  const sum = (statuses: readonly OrderStatus[]) =>
    statuses.reduce((total, status) => total + (counts[status] ?? 0), 0);

  function href(status: StatusFilter | undefined) {
    const params = new URLSearchParams(keep);
    if (status) params.set("status", status);
    const query = params.toString();
    return query ? `/orders?${query}` : "/orders";
  }

  const groups: Item[] = [
    { status: undefined, label: "All", count: sum(ORDER_STATUSES) },
    ...ORDER_STATUS_GROUP_NAMES.map((group) => ({
      status: group,
      label: ORDER_STATUS_GROUP_LABELS[group],
      count: sum(ORDER_STATUS_GROUPS[group]),
      title: ORDER_STATUS_GROUPS[group].map((status) => ORDER_STATUS_LABELS[status]).join(", "),
    })),
  ];
  const singles: Item[] = ORDER_STATUSES.map((status) => ({
    status,
    label: ORDER_STATUS_LABELS[status],
    count: counts[status] ?? 0,
  }));

  function renderItem(item: Item) {
    const selected = item.status === active;
    return (
      <li key={item.status ?? "all"}>
        <Link
          href={href(item.status)}
          aria-current={selected ? "page" : undefined}
          title={item.title}
          scroll={false}
          className={cn(
            "-mb-px flex h-10 items-center gap-2 rounded-t-md border-b-2 px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            selected
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
          {item.title && <span className="sr-only">: {item.title}</span>}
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
  }

  return (
    <nav aria-label="Filter by status" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex min-w-max items-center gap-1 border-b border-border">
        {groups.map(renderItem)}
        <li aria-hidden="true" className="mx-1 h-5 w-px self-center bg-border" />
        {singles.map(renderItem)}
      </ul>
    </nav>
  );
}
