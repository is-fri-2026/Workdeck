import { StatCard } from "@/components/admin/stat-card";
import { formatDuration } from "@/lib/time";

type TechnicianStatsProps = {
  todayOrders: number;
  todayInProgress: number;
  monthCompleted: number;
  monthWorkSeconds: number;
  /** Null when the technician finished no completed order this month. */
  monthAverageSeconds: number | null;
};

/** The four profile metrics (P-3, decisions 4 to 6). */
export function TechnicianStats({
  todayOrders,
  todayInProgress,
  monthCompleted,
  monthWorkSeconds,
  monthAverageSeconds,
}: TechnicianStatsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        icon="orders-today"
        label="Today's orders"
        value={todayOrders}
        detail={`${todayInProgress} in progress`}
      />
      <StatCard
        icon="orders-completed"
        label="Completed this month"
        value={monthCompleted}
        iconClassName="bg-emerald-50 text-emerald-600"
      />
      <StatCard
        icon="work-hours"
        label="Work hours this month"
        value={formatDuration(monthWorkSeconds)}
        iconClassName="bg-indigo-50 text-indigo-600"
      />
      <StatCard
        icon="average-time"
        label="Average time per order"
        value={monthAverageSeconds === null ? "—" : formatDuration(monthAverageSeconds)}
        iconClassName="bg-amber-50 text-amber-600"
      />
    </div>
  );
}
