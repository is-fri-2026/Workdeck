import type { Metadata } from "next";
import { CompanyFormDialog } from "@/components/admin/company-form-dialog";
import { CompanyTable } from "@/components/admin/company-table";
import { EmptyState } from "@/components/admin/empty-state";
import { ListFilters } from "@/components/admin/list-filters";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { SURFACE } from "@/components/admin/styles";
import { requireRole } from "@/lib/auth";
import { pluralize } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/admin/button-link";

export const metadata: Metadata = {
  title: "Dashboard · Workdeck",
};

const MANAGER_FILTERS = ["all", "with", "without"] as const;
type ManagerFilter = (typeof MANAGER_FILTERS)[number];

function readManagerFilter(value: unknown): ManagerFilter {
  return MANAGER_FILTERS.find((filter) => filter === value) ?? "all";
}

/** The administrator's dashboard: the two cards and the company list (ADM-1, AD-1 to AD-3). */
export default async function AdminDashboardPage({ searchParams }: PageProps<"/admin">) {
  await requireRole("system_admin");

  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const manager = readManagerFilter(params.manager);

  const supabase = await createClient();
  const [overview, companies] = await Promise.all([
    supabase.rpc("get_admin_overview").single(),
    supabase.rpc("get_admin_companies", {
      p_search: search || undefined,
      p_has_manager: manager === "all" ? undefined : manager === "with",
    }),
  ]);
  if (overview.error) throw new Error(`Could not load the overview: ${overview.error.message}`);
  if (companies.error) throw new Error(`Could not load the companies: ${companies.error.message}`);

  const { company_count: companyCount, manager_count: managerCount, technician_count: technicianCount } =
    overview.data;
  const rows = companies.data;
  const filtered = search !== "" || manager !== "all";

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Every company on Workdeck, with its managers and technicians."
        actions={<CompanyFormDialog mode="create" />}
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <StatCard icon="companies" label="Companies" value={companyCount} />
        <StatCard
          icon="users"
          label="Users"
          value={managerCount + technicianCount}
          detail={`${pluralize(managerCount, "manager")} · ${pluralize(technicianCount, "technician")}`}
        />
      </div>

      <section aria-labelledby="companies-heading" className="mt-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="companies-heading" className="text-lg font-semibold text-foreground">
            Companies
          </h2>
          <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {filtered
              ? `${rows.length} of ${pluralize(companyCount, "company")}`
              : pluralize(companyCount, "company")}
          </p>
        </div>

        <ListFilters
          search={{
            param: "q",
            value: search,
            label: "Search companies",
            placeholder: "Search by company name or code",
          }}
          selects={[
            {
              param: "manager",
              label: "Manager",
              value: manager,
              defaultValue: "all",
              options: [
                { value: "all", label: "All companies" },
                { value: "with", label: "With a manager" },
                { value: "without", label: "Without a manager" },
              ],
            },
          ]}
        />

        <div className={cn(SURFACE, "mt-4 overflow-hidden")}>
          {rows.length > 0 ? (
            <CompanyTable companies={rows} />
          ) : filtered ? (
            <EmptyState
              icon="search"
              title="No companies match"
              description="Try another name or code, or clear the filters."
              action={
                <ButtonLink href="/admin" className="h-9 bg-card">
                  Clear filters
                </ButtonLink>
              }
            />
          ) : (
            <EmptyState
              icon="companies"
              title="No companies yet"
              description="Add the first company and its managers to get started."
              action={<CompanyFormDialog mode="create" />}
            />
          )}
        </div>
      </section>
    </>
  );
}
