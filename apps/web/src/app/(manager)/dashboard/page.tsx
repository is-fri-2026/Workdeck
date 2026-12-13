import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { ActiveOrdersCard, type ActiveOrderRow } from "@/components/manager/active-orders-card";
import { CreateOrderSheet } from "@/components/manager/create-order-sheet";
import { DashboardSparkline, type SparkDay } from "@/components/manager/dashboard-sparkline";
import { DashboardStatusSplit, type StatusPart } from "@/components/manager/dashboard-status-split";
import { DashboardTrend } from "@/components/manager/dashboard-trend";
import { TechnicianWorkloadCard, type WorkloadRow } from "@/components/manager/technician-workload-card";
import { requireRole } from "@/lib/auth";
import { compareWithYesterday } from "@/lib/dashboard";
import { ORDER_STATUS_GROUPS, ORDER_STATUS_LABELS, type AvailabilityState, type OrderStatus } from "@/lib/labels";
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

export const metadata: Metadata = {
  title: "Dashboard · Workdeck",
};

const ACTIVE_ROWS = 5;
const CHART_DAYS = 7;
/** At demo scale one page of technicians is enough (A-30), as on the calendar. */
const TECHNICIAN_LIMIT = 50;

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
 * Every active technician with today's workload, least loaded first: by
 * scheduled minutes, then order count, then name (A-84). A technician with no
 * order today has no workload row, so they count 0.
 */
function workloadRows(
  technicians: { id: string; full_name: string; specializations: string[] | null; availability: AvailabilityState }[] | null,
  workload: { technician_id: string; scheduled_minutes: number; order_count: number }[] | null,
): WorkloadRow[] {
  const counts = new Map((workload ?? []).map((row) => [row.technician_id, row]));
  return (technicians ?? [])
    .map((row) => ({
      id: row.id,
      name: row.full_name,
      specializations: row.specializations ?? [],
      availability: row.availability,
      scheduledMinutes: counts.get(row.id)?.scheduled_minutes ?? 0,
      orderCount: counts.get(row.id)?.order_count ?? 0,
    }))
    .sort(
      (a, b) =>
        a.scheduledMinutes - b.scheduledMinutes ||
        a.orderCount - b.orderCount ||
        a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
    );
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
    teamResult,
    workloadResult,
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
    // Name, specializations and availability of the active technicians (A-84).
    supabase.rpc("get_team_technicians", {
      p_day_from: todayRange.from,
      p_day_to: todayRange.to,
      p_limit: TECHNICIAN_LIMIT,
    }),
    // The same numbers as the calendar's technician column for today (MGR-3, A-84).
    supabase.rpc("get_technician_workload", { p_from: todayRange.from, p_to: todayRange.to }),
  ]);

  if (todayResult.error) throw new Error(`Could not load the dashboard: ${todayResult.error.message}`);
  if (yesterdayResult.error) throw new Error(`Could not load yesterday's numbers: ${yesterdayResult.error.message}`);
  if (dailyResult.error) throw new Error(`Could not load the daily numbers: ${dailyResult.error.message}`);
  if (activeResult.error) throw new Error(`Could not load the active orders: ${activeResult.error.message}`);
  if (statusCountsResult.error) throw new Error(`Could not load the status counts: ${statusCountsResult.error.message}`);
  if (urgentCountsResult.error) throw new Error(`Could not load the urgent counts: ${urgentCountsResult.error.message}`);
  if (teamResult.error) throw new Error(`Could not load the technicians: ${teamResult.error.message}`);
  if (workloadResult.error) throw new Error(`Could not load the workload: ${workloadResult.error.message}`);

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
  const workload = workloadRows(teamResult.data, workloadResult.data);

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
        <TechnicianWorkloadCard rows={workload} calendarHref={`/calendar?view=day&date=${today}`} />
      </div>
    </div>
  );
}
