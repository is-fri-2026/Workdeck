import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/admin/button-link";
import { EmptyState } from "@/components/admin/empty-state";
import { SURFACE } from "@/components/admin/styles";
import { CreateOrderSheet } from "@/components/manager/create-order-sheet";
import { TechnicianAccountActions } from "@/components/manager/technician-account-actions";
import { TechnicianOrdersTable } from "@/components/manager/technician-orders-table";
import { TechnicianProfileHeader } from "@/components/manager/technician-profile-header";
import { TechnicianStats } from "@/components/manager/technician-stats";
import { WeekNavigator } from "@/components/manager/week-navigator";
import { WeeklyActivityCharts, type ActivityDay } from "@/components/manager/weekly-activity-charts";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  dayRange,
  formatDayLong,
  formatWeekdayShort,
  formatWeekLabel,
  monthRange,
  parseWeekParam,
  shiftWeek,
  todayString,
  weekDays,
  weekRange,
  weekRangeFromMonday,
} from "@/lib/time";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { id } = await params;
  const profile = await requireRole("manager");
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", id)
    .eq("company_id", profile.company_id ?? "")
    .eq("role", "technician")
    .is("deactivated_at", null)
    .maybeSingle();

  return {
    title: data ? `${data.full_name} · Team · Workdeck` : "Technician · Workdeck",
  };
}

const RECENT_ORDERS = 5;

export default async function TechnicianDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const profile = await requireRole("manager");
  const supabase = await createClient();

  const now = new Date();
  const monday = parseWeekParam(typeof query.week === "string" ? query.week : undefined, now);
  const week = weekRangeFromMonday(monday);
  const today = dayRange(now);
  const month = monthRange(now);

  const [technicianResult, availabilityResult, currentResult, statsResult, recentResult, activityResult, teamResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, phone, specializations, must_change_password, created_at")
        .eq("id", id)
        .eq("company_id", profile.company_id ?? "")
        .eq("role", "technician")
        .is("deactivated_at", null)
        .maybeSingle(),
      supabase.from("technician_availability").select("availability").eq("technician_id", id).maybeSingle(),
      supabase
        .from("order_technicians")
        .select("work_orders(order_code, job_title)")
        .eq("technician_id", id)
        .in("work_state", ["working", "on_break"])
        .limit(1)
        .maybeSingle(),
      supabase.rpc("get_technician_stats", {
        p_technician_id: id,
        p_day_from: today.from,
        p_day_to: today.to,
        p_month_from: month.from,
        p_month_to: month.to,
      }),
      supabase.rpc("get_technician_orders", {
        p_technician_id: id,
        p_sort: "assigned",
        p_limit: RECENT_ORDERS,
      }),
      supabase.rpc("get_technician_daily_activity", {
        p_technician_id: id,
        p_from: week.from,
        p_to: week.to,
      }),
      supabase
        .from("profiles")
        .select("id, full_name")
        .eq("company_id", profile.company_id ?? "")
        .eq("role", "technician")
        .is("deactivated_at", null)
        .order("full_name"),
    ]);

  const technician = technicianResult.data;
  if (!technician) notFound();

  const stats = statsResult.data?.[0];
  const recentOrders = recentResult.data ?? [];
  const currentOrder = currentResult.data?.work_orders ?? null;

  const activityByDay = new Map((activityResult.data ?? []).map((row) => [row.day, row]));
  const todayDay = todayString(now);
  const days: ActivityDay[] = weekDays(monday).map((day) => ({
    day,
    label: formatWeekdayShort(day),
    fullLabel: formatDayLong(day),
    isToday: day === todayDay,
    workSeconds: activityByDay.get(day)?.work_seconds ?? 0,
    completedOrders: activityByDay.get(day)?.completed_orders ?? 0,
  }));

  const isCurrentWeek = monday === weekRange(now).monday;
  const technicians = (teamResult.data ?? []).map((row) => ({ id: row.id, name: row.full_name }));

  return (
    <div className="flex flex-col gap-6">
      <TechnicianProfileHeader
        fullName={technician.full_name}
        email={technician.email}
        phone={technician.phone}
        specializations={technician.specializations ?? []}
        mustChangePassword={technician.must_change_password}
        createdAt={technician.created_at}
        availability={availabilityResult.data?.availability ?? "available"}
        currentOrder={
          currentOrder ? { code: currentOrder.order_code ?? "", jobTitle: currentOrder.job_title } : null
        }
        action={<CreateOrderSheet technicianId={technician.id} technicians={technicians} today={todayDay} />}
      />

      <TechnicianStats
        todayOrders={stats?.today_orders ?? 0}
        todayInProgress={stats?.today_in_progress ?? 0}
        monthCompleted={stats?.month_completed ?? 0}
        monthWorkSeconds={stats?.month_work_seconds ?? 0}
        monthAverageSeconds={stats?.month_average_work_seconds ?? null}
      />

      <section className={SURFACE} aria-labelledby="recent-orders-title">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
          <h2 id="recent-orders-title" className="flex items-center gap-2.5 text-lg font-semibold text-foreground">
            <ClipboardList className="size-5 text-primary" aria-hidden="true" />
            Recent orders
          </h2>
          <ButtonLink href={`/team/${technician.id}/orders`} variant="outline" className="h-9 bg-card px-3">
            View all orders
          </ButtonLink>
        </header>
        {recentOrders.length > 0 ? (
          <div className="overflow-x-auto border-t border-border">
            <TechnicianOrdersTable orders={recentOrders} compact />
          </div>
        ) : (
          <div className="border-t border-border">
            <EmptyState icon="activity" title="No work orders yet." className="py-10" />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="weekly-activity-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="weekly-activity-title" className="text-lg font-semibold text-foreground">
            Weekly activity
          </h2>
          <WeekNavigator
            basePath={`/team/${technician.id}`}
            label={formatWeekLabel(monday)}
            previousWeek={shiftWeek(monday, -1)}
            nextWeek={shiftWeek(monday, 1)}
            isCurrentWeek={isCurrentWeek}
          />
        </div>
        <WeeklyActivityCharts days={days} />
      </section>

      <TechnicianAccountActions
        technicianId={technician.id}
        name={technician.full_name}
        mustChangePassword={technician.must_change_password}
      />
    </div>
  );
}
