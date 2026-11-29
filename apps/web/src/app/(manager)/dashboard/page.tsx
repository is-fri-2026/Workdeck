import { UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { SURFACE } from "@/components/admin/styles";
import { ActiveOrdersCard, type ActiveOrderRow } from "@/components/manager/active-orders-card";
import { CreateOrderSheet } from "@/components/manager/create-order-sheet";
import { DashboardSparkline, type SparkDay } from "@/components/manager/dashboard-sparkline";
import { DashboardStatusSplit, type StatusPart } from "@/components/manager/dashboard-status-split";
import { DashboardTrend } from "@/components/manager/dashboard-trend";
import { requireRole } from "@/lib/auth";
import { compareWithYesterday } from "@/lib/dashboard";
import { ORDER_STATUS_GROUPS, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import {
  dayRange,
  dayStartIso,
  formatDayLong,
  formatDuration,
  formatFullDate,
  greeting,
  lastDays,
  sameTimeYesterday,
  todayString,
} from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard · Workdeck",
};

const ACTIVE_ROWS = 5;
const CHART_DAYS = 7;

/** "/orders?…" with only the given parameters. */
function ordersHref(values: Record<string, string>): string {
  return `/orders?${new URLSearchParams(values).toString()}`;
}

/** The note under each card, pinned to the bottom so the notes line up. */
function CardNote({ children }: { children: string }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

/** One part per status, in the given order. A status with no orders has no row, so it counts 0. */
function statusSplit(
  rows: { status: OrderStatus; order_count: number }[] | null,
  statuses: readonly OrderStatus[],
): StatusPart[] {
  const counts = new Map((rows ?? []).map((row) => [row.status, row.order_count]));
  return statuses.map((status) => ({ status, label: ORDER_STATUS_LABELS[status], count: counts.get(status) ?? 0 }));
}

/**
 * The manager dashboard (MGR-1, MGR-2): four metric cards that open the
 * matching orders (A-44), today's active orders (A-45), and New work order.
 * Completed and average cover today, compared with the same time yesterday
 * (A-42), with the last 7 days as small bars (A-43). Urgent and active show
 * their orders right now, split by status (A-43).
 */
export default async function ManagerDashboardPage() {
  const profile = await requireRole("manager");
  const supabase = await createClient();

  const now = new Date();
  const today = todayString(now);
  const todayRange = dayRange(now);
  const yesterdayEnd = sameTimeYesterday(now);
  const yesterdayStart = dayRange(yesterdayEnd).from;
  const days = lastDays(CHART_DAYS, now);

  const [
    todayResult,
    yesterdayResult,
    dailyResult,
    activeResult,
    techniciansResult,
    statusCountsResult,
    urgentCountsResult,
  ] = await Promise.all([
    supabase.rpc("get_manager_dashboard", { p_from: todayRange.from, p_to: now.toISOString() }).single(),
    supabase
      .rpc("get_manager_dashboard", { p_from: yesterdayStart, p_to: yesterdayEnd.toISOString() })
      .single(),
    supabase.rpc("get_manager_daily_completed", {
      p_from: dayStartIso(days[0]) ?? todayRange.from,
      p_to: todayRange.to,
    }),
    supabase.rpc("get_work_orders", {
      p_statuses: [...ORDER_STATUS_GROUPS.active],
      p_from: todayRange.from,
      p_to: todayRange.to,
      p_sort: "earliest",
      p_limit: ACTIVE_ROWS,
    }),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("company_id", profile.company_id ?? "")
      .eq("role", "technician")
      .is("deactivated_at", null)
      .order("full_name"),
    supabase.rpc("get_work_order_counts", {}),
    supabase.rpc("get_work_order_counts", { p_priority: "urgent" }),
  ]);

  if (todayResult.error) throw new Error(`Could not load the dashboard: ${todayResult.error.message}`);
  if (yesterdayResult.error) throw new Error(`Could not load yesterday's numbers: ${yesterdayResult.error.message}`);
  if (dailyResult.error) throw new Error(`Could not load the daily numbers: ${dailyResult.error.message}`);
  if (activeResult.error) throw new Error(`Could not load the active orders: ${activeResult.error.message}`);
  if (statusCountsResult.error) throw new Error(`Could not load the status counts: ${statusCountsResult.error.message}`);
  if (urgentCountsResult.error) throw new Error(`Could not load the urgent counts: ${urgentCountsResult.error.message}`);

  const stats = todayResult.data;
  const yesterday = yesterdayResult.data;

  const completedTrend = compareWithYesterday(stats.completed, yesterday.completed, "higher");
  const averageTrend = compareWithYesterday(
    stats.average_duration_seconds,
    yesterday.average_duration_seconds,
    "lower",
  );

  // The days with no completed order have no row, so they are filled here.
  const byDay = new Map((dailyResult.data ?? []).map((row) => [row.day, row]));
  const completedDays: SparkDay[] = days.map((day) => {
    const count = byDay.get(day)?.completed_orders ?? 0;
    return {
      day,
      label: formatDayLong(day),
      value: count,
      text: count === 0 ? "No orders completed" : `${count} ${count === 1 ? "order" : "orders"} completed`,
      isToday: day === today,
    };
  });
  const averageDays: SparkDay[] = days.map((day) => {
    const seconds = byDay.get(day)?.average_duration_seconds ?? null;
    return {
      day,
      label: formatDayLong(day),
      value: seconds === null ? 0 : Math.round(seconds / 60),
      text: seconds === null ? "No completed orders" : `Average ${formatDuration(seconds)}`,
      isToday: day === today,
    };
  });

  const activeOrders: ActiveOrderRow[] = (activeResult.data ?? []).map((order) => ({
    id: order.id,
    order_code: order.order_code,
    job_title: order.job_title,
    category: order.category,
    client_name: order.client_name,
    client_address: order.client_address,
    technician_names: order.technician_names,
    priority: order.priority,
    status: order.status,
  }));
  const activeTotal = activeResult.data?.[0]?.total_count ?? 0;

  const urgentParts = statusSplit(urgentCountsResult.data, ORDER_STATUS_GROUPS.open);
  const activeParts = statusSplit(statusCountsResult.data, ORDER_STATUS_GROUPS.active);

  const technicians = (techniciansResult.data ?? []).map((row) => ({ id: row.id, name: row.full_name }));
  const firstName = profile.full_name.trim().split(/\s+/)[0];
  const completedHref = ordersHref({ status: "completed", finished: today });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${greeting(now)}, ${firstName}`}
        description={`Here is your overview for ${formatFullDate(now)}.`}
        actions={
          <CreateOrderSheet technicians={technicians} today={today} triggerLabel="New work order" showViewOrder />
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon="urgent"
          label="Urgent orders"
          value={stats.urgent_open}
          href={ordersHref({ status: "open", priority: "urgent" })}
          iconClassName="bg-priority-urgent text-priority-urgent-foreground"
          footer={
            <div className="flex flex-col gap-3">
              <DashboardStatusSplit
                parts={urgentParts}
                label="Urgent orders by status"
                colorClassName="text-priority-urgent-foreground"
              />
              <CardNote>Open urgent orders by status, right now.</CardNote>
            </div>
          }
        />
        <StatCard
          icon="orders-active"
          label="Active orders"
          value={stats.active}
          href={ordersHref({ status: "active" })}
          footer={
            <div className="flex flex-col gap-3">
              <DashboardStatusSplit parts={activeParts} label="Active orders by status" colorClassName="text-primary" />
              <CardNote>Active orders by status, right now.</CardNote>
            </div>
          }
        />
        <StatCard
          icon="orders-completed"
          label="Completed today"
          value={stats.completed}
          detail={completedTrend && <DashboardTrend trend={completedTrend} />}
          href={completedHref}
          iconClassName="bg-emerald-50 text-emerald-600"
          footer={
            <div className="flex flex-col gap-3">
              <DashboardSparkline days={completedDays} label="Completed orders per day" colorClassName="text-emerald-600" />
              <CardNote>Orders completed today, until now.</CardNote>
            </div>
          }
        />
        <StatCard
          icon="average-time"
          label="Average order time"
          value={stats.average_duration_seconds === null ? "—" : formatDuration(stats.average_duration_seconds)}
          detail={averageTrend && <DashboardTrend trend={averageTrend} />}
          href={completedHref}
          iconClassName="bg-amber-50 text-amber-600"
          footer={
            <div className="flex flex-col gap-3">
              <DashboardSparkline days={averageDays} label="Average order time per day" colorClassName="text-amber-600" />
              <CardNote>From the first start to the last finish.</CardNote>
            </div>
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <ActiveOrdersCard
          orders={activeOrders}
          totalCount={activeTotal}
          viewAllHref={ordersHref({ status: "active", from: today, to: today })}
        />
        <WorkloadPlaceholder />
      </div>
    </div>
  );
}

/** The place kept for the workload section (MGR-3), built in a later task (A-46). */
function WorkloadPlaceholder() {
  return (
    <section className={cn(SURFACE, "flex flex-col p-5")} aria-labelledby="workload-title">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <UsersRound className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="workload-title" className="text-lg leading-snug font-semibold text-foreground">
            Technician workload
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Scheduled hours and orders per technician.</p>
        </div>
      </div>
      <div className="mt-4 flex flex-1 items-center justify-center rounded-lg border border-dashed border-border bg-muted/40 px-4 py-10 text-center">
        <p className="text-sm font-medium text-muted-foreground">Coming soon</p>
      </div>
    </section>
  );
}
