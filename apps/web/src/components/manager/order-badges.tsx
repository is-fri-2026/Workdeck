import {
  ArrowDown,
  ArrowUp,
  Equal,
  FileText,
  Gauge,
  Hammer,
  TriangleAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  CONFIRMATION_LABELS,
  ORDER_CATEGORY_LABELS,
  ORDER_PRIORITY_LABELS,
  ORDER_STATUS_LABELS,
  WORK_STATE_LABELS,
  type ConfirmationState,
  type OrderCategory,
  type OrderPriority,
  type OrderStatus,
  type WorkState,
} from "@/lib/labels";
import { cn } from "@/lib/utils";

/*
 * Status, priority, category and technician-state badges (Design.md 2.2 to
 * 2.4, 5.2 and 5.7). Each carries its text label, so color is never the only
 * signal. The class names are written out so Tailwind can see them.
 */

const BADGE =
  "inline-flex h-6 w-fit items-center gap-1.5 rounded-md px-2 text-xs font-semibold whitespace-nowrap [&>svg]:size-3.5";

const STATUS_CLASSES: Record<OrderStatus, string> = {
  new: "bg-status-new text-status-new-foreground",
  waiting: "bg-status-waiting text-status-waiting-foreground",
  scheduled: "bg-status-scheduled text-status-scheduled-foreground",
  in_progress: "bg-status-in-progress text-status-in-progress-foreground",
  completed: "bg-status-completed text-status-completed-foreground",
  cancelled: "bg-status-cancelled text-status-cancelled-foreground",
};

const PRIORITY_CLASSES: Record<OrderPriority, string> = {
  urgent: "bg-priority-urgent text-priority-urgent-foreground",
  high: "bg-priority-high text-priority-high-foreground",
  normal: "bg-priority-normal text-priority-normal-foreground",
  low: "bg-priority-low text-priority-low-foreground ring-1 ring-border ring-inset",
};

const PRIORITY_ICONS: Record<OrderPriority, LucideIcon> = {
  urgent: TriangleAlert,
  high: ArrowUp,
  normal: Equal,
  low: ArrowDown,
};

const CATEGORY_CLASSES: Record<OrderCategory, string> = {
  service: "bg-category-service text-category-service-foreground",
  installation: "bg-category-installation text-category-installation-foreground",
  breakdown: "bg-category-breakdown text-category-breakdown-foreground",
  inspection: "bg-category-inspection text-category-inspection-foreground",
  administration: "bg-category-administration text-category-administration-foreground",
};

export const CATEGORY_ICONS: Record<OrderCategory, LucideIcon> = {
  service: Wrench,
  installation: Hammer,
  breakdown: TriangleAlert,
  inspection: Gauge,
  administration: FileText,
};

// Design.md 5.7: these states reuse the status colors.
const CONFIRMATION_CLASSES: Record<ConfirmationState, string> = {
  pending: STATUS_CLASSES.waiting,
  accepted: STATUS_CLASSES.completed,
  decline_requested: STATUS_CLASSES.cancelled,
};

const WORK_STATE_CLASSES: Record<WorkState, string> = {
  not_started: STATUS_CLASSES.new,
  working: STATUS_CLASSES.in_progress,
  on_break: STATUS_CLASSES.waiting,
  finished: STATUS_CLASSES.completed,
};

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return <span className={cn(BADGE, STATUS_CLASSES[status], className)}>{ORDER_STATUS_LABELS[status]}</span>;
}

export function PriorityBadge({ priority, className }: { priority: OrderPriority; className?: string }) {
  const Icon = PRIORITY_ICONS[priority];
  return (
    <span className={cn(BADGE, PRIORITY_CLASSES[priority], className)}>
      <Icon aria-hidden="true" />
      {ORDER_PRIORITY_LABELS[priority]}
    </span>
  );
}

export function CategoryBadge({ category, className }: { category: OrderCategory; className?: string }) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <span className={cn(BADGE, CATEGORY_CLASSES[category], className)}>
      <Icon aria-hidden="true" />
      {ORDER_CATEGORY_LABELS[category]}
    </span>
  );
}

export function ConfirmationBadge({ state, className }: { state: ConfirmationState; className?: string }) {
  return <span className={cn(BADGE, CONFIRMATION_CLASSES[state], className)}>{CONFIRMATION_LABELS[state]}</span>;
}

export function WorkStateBadge({ state, className }: { state: WorkState; className?: string }) {
  return <span className={cn(BADGE, WORK_STATE_CLASSES[state], className)}>{WORK_STATE_LABELS[state]}</span>;
}
