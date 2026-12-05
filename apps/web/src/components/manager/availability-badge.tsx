import { cn } from "@/lib/utils";
import { AVAILABILITY_LABELS, type AvailabilityState } from "@/lib/labels";

const COLORS: Record<AvailabilityState, { dot: string; text: string; bg: string }> = {
  on_site: {
    dot: "bg-availability-on-site",
    text: "text-emerald-700",
    bg: "bg-emerald-50",
  },
  on_break: {
    dot: "bg-availability-on-break",
    text: "text-amber-700",
    bg: "bg-amber-50",
  },
  available: {
    dot: "bg-availability-available",
    text: "text-blue-700",
    bg: "bg-blue-50",
  },
};

type AvailabilityBadgeProps = {
  availability: AvailabilityState;
  className?: string;
};

export function AvailabilityBadge({ availability, className }: AvailabilityBadgeProps) {
  const colors = COLORS[availability];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        colors.bg,
        colors.text,
        className,
      )}
    >
      <span className={cn("size-2 rounded-full", colors.dot)} aria-hidden="true" />
      {AVAILABILITY_LABELS[availability]}
    </span>
  );
}
