import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import type { Trend } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

const TONE_CLASSES: Record<Trend["tone"], string> = {
  good: "text-emerald-600",
  bad: "text-destructive",
  neutral: "text-muted-foreground",
};

/**
 * The change against the same time yesterday (A-42). Color follows meaning,
 * and the arrow and text carry it too, so color is never the only signal.
 */
export function DashboardTrend({ trend }: { trend: Trend }) {
  const Icon = trend.direction === "up" ? ArrowUp : trend.direction === "down" ? ArrowDown : Minus;
  const spoken =
    trend.direction === "same"
      ? "No change from the same time yesterday"
      : `${trend.direction === "up" ? "Up" : "Down"} ${trend.percent}% from the same time yesterday`;

  return (
    <span className="flex flex-col leading-tight">
      <span
        className={cn("inline-flex items-center gap-1 text-sm font-semibold tabular-nums", TONE_CLASSES[trend.tone])}
        aria-hidden="true"
      >
        <Icon className="size-3.5" />
        {trend.direction === "same" ? "No change" : `${trend.percent}%`}
      </span>
      <span className="text-xs text-muted-foreground" aria-hidden="true">
        vs yesterday
      </span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
