"use client";

import { Bar, BarChart, Cell } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

export type SparkDay = {
  /** "yyyy-MM-dd" */
  day: string;
  /** "Monday, 9 Nov" for the tooltip. */
  label: string;
  value: number;
  /** The value as text, such as "4 orders" or "1 h 45 min". */
  text: string;
  isToday: boolean;
};

type DashboardSparklineProps = {
  days: SparkDay[];
  /** What the bars measure, for assistive technology. */
  label: string;
  /** A text color class. The bars are drawn in this color. */
  colorClassName: string;
};

/**
 * Seven small bars, today in the full accent color and the other days as a
 * tint (A-43, Design.md 5.5). The card's text states today's value, so the
 * chart is a visual summary and has no axes.
 */
export function DashboardSparkline({ days, label, colorClassName }: DashboardSparklineProps) {
  const config = { value: { label } } satisfies ChartConfig;
  const summary = days.map((day) => `${day.label}: ${day.text}`).join("; ");

  return (
    <figure className="m-0">
      <ChartContainer config={config} className={cn("aspect-auto h-14 w-full", colorClassName)}>
        <BarChart data={days} margin={{ top: 2, right: 0, bottom: 0, left: 0 }} barCategoryGap="16%">
          <ChartTooltip
            cursor={false}
            content={({ active, payload }) => {
              const datum = active ? (payload?.[0]?.payload as SparkDay | undefined) : undefined;
              if (!datum) return null;
              return (
                <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-[0_4px_10px_rgba(15,23,42,0.07)]">
                  <p className="font-medium text-foreground">{datum.label}</p>
                  <p className="mt-0.5 text-muted-foreground tabular-nums">{datum.text}</p>
                </div>
              );
            }}
          />
          <Bar dataKey="value" radius={[3, 3, 0, 0]} minPointSize={2} isAnimationActive={false}>
            {days.map((day) => (
              <Cell key={day.day} fill="currentColor" fillOpacity={day.isToday ? 1 : 0.25} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
      <figcaption className="sr-only">
        {label}, last 7 days. {summary}.
      </figcaption>
    </figure>
  );
}
