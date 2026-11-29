import type { Metadata } from "next";
import { EmptyState } from "@/components/admin/empty-state";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { SURFACE } from "@/components/admin/styles";
import { AddTechnicianDialog } from "@/components/manager/add-technician-dialog";
import { TeamFilters } from "@/components/manager/team-filters";
import { TeamPagination } from "@/components/manager/team-pagination";
import { TechnicianCard } from "@/components/manager/technician-card";
import { requireRole } from "@/lib/auth";
import type { AvailabilityState } from "@/lib/labels";
import { mergeSpecializations } from "@/lib/specializations";
import { createClient } from "@/lib/supabase/server";
import { dayRange } from "@/lib/time";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Team · Workdeck",
};

const PAGE_SIZE = 12;

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function param(raw: string | string[] | undefined): string {
  return typeof raw === "string" ? raw : "";
}

export default async function TeamPage({ searchParams }: Props) {
  const profile = await requireRole("manager");
  const supabase = await createClient();
  const params = await searchParams;

  const search = param(params.q);
  const status = param(params.status) || "all";
  const specialization = param(params.specialization);
  const pageParam = Math.max(1, parseInt(param(params.page) || "1", 10) || 1);

  const today = dayRange();

  // Three parallel reads: stats, specialization options, and technician list.
  const [statsResult, specsResult, techResult] = await Promise.all([
    supabase.from("technician_availability").select("availability"),
    supabase
      .from("profiles")
      .select("specializations")
      .eq("company_id", profile.company_id ?? "")
      .eq("role", "technician")
      .is("deactivated_at", null),
    supabase.rpc("get_team_technicians", {
      p_day_from: today.from,
      p_day_to: today.to,
      p_search: search || undefined,
      p_availability: (status !== "all" ? status : undefined) as AvailabilityState | undefined,
      p_specialization: specialization || undefined,
      p_limit: PAGE_SIZE,
      p_offset: (pageParam - 1) * PAGE_SIZE,
    }),
  ]);

  // Stats
  const statsRows = statsResult.data ?? [];
  const statTotal = statsRows.length;
  const statOnSite = statsRows.filter((r) => r.availability === "on_site").length;
  const statOnBreak = statsRows.filter((r) => r.availability === "on_break").length;
  const statAvailable = statsRows.filter((r) => r.availability === "available").length;

  // Specialization filter options
  const allSpecs = (specsResult.data ?? []).flatMap((r) => r.specializations ?? []);
  const specOptions = mergeSpecializations(allSpecs);

  // Technicians
  const technicians = techResult.data ?? [];
  const totalCount = technicians[0]?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(pageParam, totalPages);

  const hasAnyTechnicians = statTotal > 0;
  const hasResults = technicians.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Team"
        description="Manage technicians, specializations, and availability."
        actions={<AddTechnicianDialog />}
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="team-total" label="Total" value={statTotal} />
        <StatCard
          icon="team-on-site"
          label="On site"
          value={statOnSite}
          iconClassName="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          icon="team-on-break"
          label="On break"
          value={statOnBreak}
          iconClassName="bg-amber-50 text-amber-600"
        />
        <StatCard
          icon="team-available"
          label="Available"
          value={statAvailable}
          iconClassName="bg-blue-50 text-blue-600"
        />
      </div>

      {/* Filters */}
      {hasAnyTechnicians && (
        <TeamFilters
          search={search}
          status={status}
          specialization={specialization}
          specializations={specOptions}
        />
      )}

      {/* Grid or empty state */}
      {hasResults ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {technicians.map((tech) => (
              <TechnicianCard
                key={tech.id}
                id={tech.id}
                fullName={tech.full_name}
                email={tech.email}
                phone={tech.phone}
                specializations={tech.specializations}
                availability={tech.availability}
                todayOrders={tech.today_orders}
                todayInProgress={tech.today_in_progress}
              />
            ))}
          </div>
          <TeamPagination currentPage={currentPage} totalPages={totalPages} />
        </>
      ) : (
        <div className={cn(SURFACE)}>
          <EmptyState
            icon={hasAnyTechnicians ? "search" : "technicians"}
            title={
              hasAnyTechnicians
                ? "No technicians match these filters."
                : "No technicians yet"
            }
            description={
              hasAnyTechnicians
                ? "Try a different search or filter."
                : "Add your first technician to get started."
            }
            action={
              !hasAnyTechnicians ? <AddTechnicianDialog /> : undefined
            }
          />
        </div>
      )}
    </div>
  );
}
