import { ChevronRight, UsersRound } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/admin/button-link";
import { EmptyState } from "@/components/admin/empty-state";
import { SURFACE } from "@/components/admin/styles";
import { UserAvatar } from "@/components/admin/user-avatar";
import { pluralize, type AvailabilityState } from "@/lib/labels";
import { formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import { AvailabilityBadge } from "./availability-badge";

/** One technician on the dashboard workload card (A-84). */
export type WorkloadRow = {
  id: string;
  name: string;
  specializations: string[];
  availability: AvailabilityState;
  /** Today's `waiting`, `scheduled` and `in_progress` orders (MGR-3). */
  scheduledMinutes: number;
  orderCount: number;
};

type TechnicianWorkloadCardProps = {
  /** Every active technician, least loaded first. */
  rows: WorkloadRow[];
  /** Today's Day view of the calendar. */
  calendarHref: string;
};

/**
 * Today's scheduled hours and order count per technician on the dashboard
 * (MGR-3, A-84). Plain values only: no percentage score and no capacity bar
 * (Design.md 5.5). A row opens the technician's profile.
 */
export function TechnicianWorkloadCard({ rows, calendarHref }: TechnicianWorkloadCardProps) {
  return (
    <section className={cn(SURFACE, "flex min-w-0 flex-col")} aria-labelledby="workload-title">
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-primary">
            <UsersRound className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="workload-title" className="text-lg leading-snug font-semibold text-foreground">
              Technician workload
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Scheduled hours and open orders today.</p>
          </div>
        </div>
        <ButtonLink href={calendarHref} variant="outline" className="h-9 bg-card">
          Calendar
          <ChevronRight data-icon="inline-end" aria-hidden="true" />
        </ButtonLink>
      </header>

      {rows.length > 0 ? (
        <ul className="max-h-96 divide-y divide-border overflow-y-auto border-t border-border">
          {rows.map((row) => (
            <li key={row.id}>
              <WorkloadRowLink row={row} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon="technicians"
          className="border-t border-border"
          title="No active technicians"
          description="Technicians you add on the Team page appear here."
          action={
            <ButtonLink href="/team" variant="outline" className="h-9 bg-card">
              Open Team
            </ButtonLink>
          }
        />
      )}

      <p className="mt-auto border-t border-border px-5 py-3 text-xs text-muted-foreground">
        Waiting, scheduled and in-progress orders that start today.
      </p>
    </section>
  );
}

function WorkloadRowLink({ row }: { row: WorkloadRow }) {
  const specializations = row.specializations.join(", ");
  return (
    <Link
      href={`/team/${row.id}`}
      className="flex items-center gap-3 px-5 py-3 outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
    >
      <UserAvatar name={row.name} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-sm font-semibold text-foreground" title={row.name}>
          {row.name}
        </p>
        <p className="truncate text-xs text-muted-foreground" title={specializations || undefined}>
          {specializations || "No specializations"}
        </p>
        <AvailabilityBadge availability={row.availability} className="mt-0.5 self-start px-2 py-0 text-[11px]" />
      </div>
      <div className="shrink-0 text-right">
        {row.orderCount > 0 ? (
          <>
            <p className="text-sm font-bold text-foreground tabular-nums">{formatDuration(row.scheduledMinutes * 60)}</p>
            <p className="text-xs text-muted-foreground tabular-nums">{pluralize(row.orderCount, "order")}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No orders</p>
        )}
      </div>
    </Link>
  );
}
