"use client";

import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { SURFACE } from "@/components/admin/styles";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";

export type ActivityDay = {
  /** "yyyy-MM-dd" */
  day: string;
  /** "Mon" */
  label: string;
  /** "Monday, 9 Nov" for the tooltip. */
  fullLabel: string;
  isToday: boolean;
  workSeconds: number;
  completedOrders: number;
};

type WeeklyActivityChartsProps = {
  days: ActivityDay[];
};

const HOURS_CONFIG = { value: { label: "Work hours" } } satisfies ChartConfig;
const ORDERS_CONFIG = { value: { label: "Completed orders" } } satisfies ChartConfig;

/** Work hours and completed orders per day for one week (P-6, Design.md 5.5). */
export function WeeklyActivityCharts({ days }: WeeklyActivityChartsProps) {
  const totalSeconds = days.reduce((sum, day) => sum + day.workSeconds, 0);
  const totalOrders = days.reduce((sum, day) => sum + day.completedOrders, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartCard
        title="Work hours per day"
        total={formatDuration(totalSeconds)}
        totalLabel="this week"
        config={HOURS_CONFIG}
        data={days.map((day) => ({
          label: day.label,
          fullLabel: day.fullLabel,
          isToday: day.isToday,
          value: Math.round((day.workSeconds / 3600) * 100) / 100,
          text: formatDuration(day.workSeconds),
        }))}
        tickFormatter={(value) => `${value} h`}
        allowDecimals
        empty={totalSeconds === 0}
        emptyText="No work hours recorded this week."
      />
      <ChartCard
        title="Completed orders per day"
        total={String(totalOrders)}
        totalLabel={totalOrders === 1 ? "order this week" : "orders this week"}
        config={ORDERS_CONFIG}
        data={days.map((day) => ({
          label: day.label,
          fullLabel: day.fullLabel,
          isToday: day.isToday,
          value: day.completedOrders,
          text: `${day.completedOrders} ${day.completedOrders === 1 ? "order" : "orders"}`,
        }))}
        tickFormatter={(value) => String(value)}
        allowDecimals={false}
        empty={totalOrders === 0}
        emptyText="No orders completed this week."
      />
    </div>
  );
}

type Datum = { label: string; fullLabel: string; isToday: boolean; value: number; text: string };

function ChartCard({
  title,
  total,
  totalLabel,
  config,
  data,
  tickFormatter,
  allowDecimals,
  empty,
  emptyText,
}: {
  title: string;
  total: string;
  totalLabel: string;
  config: ChartConfig;
  data: Datum[];
  tickFormatter: (value: number) => string;
  allowDecimals: boolean;
  empty: boolean;
  emptyText: string;
}) {
  return (
    <section className={cn(SURFACE, "flex flex-col gap-4 p-5")} aria-label={title}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground tabular-nums">
          <span className="text-lg font-bold text-foreground">{total}</span> {totalLabel}
        </p>
      </header>
      <div className="relative">
        <ChartContainer config={config} className="aspect-auto h-56 w-full">
          <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              width={40}
              tickLine={false}
              axisLine={false}
              allowDecimals={allowDecimals}
              domain={[0, (max: number) => Math.max(Math.ceil(max), 1)]}
              tickFormatter={tickFormatter}
            />
            <ChartTooltip
              cursor={{ fill: "var(--muted)" }}
              content={({ active, payload }) => {
                const datum = active ? (payload?.[0]?.payload as Datum | undefined) : undefined;
                if (!datum) return null;
                return (
                  <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-[0_4px_10px_rgba(15,23,42,0.07)]">
                    <p className="font-medium text-foreground">{datum.fullLabel}</p>
                    <p className="mt-0.5 text-muted-foreground tabular-nums">{datum.text}</p>
                  </div>
                );
              }}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36}>
              {data.map((datum) => (
                <Cell
                  key={datum.label}
                  fill="var(--primary)"
                  fillOpacity={datum.isToday ? 1 : 0.3}
                />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
        {empty && (
          <p className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-sm text-muted-foreground">
            {emptyText}
          </p>
        )}
      </div>
    </section>
  );
}
