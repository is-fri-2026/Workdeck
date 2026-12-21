import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { ACTIVITY_COLUMNS, ActivityTable } from "@/components/admin/activity-table";
import { AddManagerDialog } from "@/components/admin/add-manager-dialog";
import { CompanyFormDialog } from "@/components/admin/company-form-dialog";
import { DeleteCompanyButton } from "@/components/admin/delete-company-button";
import { EmptyState } from "@/components/admin/empty-state";
import { ManagerActions } from "@/components/admin/manager-actions";
import { PageHeader } from "@/components/admin/page-header";
import { StatCard } from "@/components/admin/stat-card";
import { SURFACE } from "@/components/admin/styles";
import { AccountStatusTag, CodeTag } from "@/components/admin/tags";
import { UserAvatar } from "@/components/admin/user-avatar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { countryName } from "@/lib/countries";
import { formatWeekdays, pluralize } from "@/lib/labels";
import { MAX_MANAGERS, companyToValues } from "@/lib/schemas/company";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatTimeOfDay } from "@/lib/time";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/admin/button-link";

export const metadata: Metadata = {
  title: "Company · Workdeck",
};

const RECENT_ACTIVITY = 10;

const HEAD = "h-11 px-4 text-[13px] font-semibold text-muted-foreground first:pl-5 last:pr-5";
const CELL = "px-4 py-3.5 align-middle first:pl-5 last:pr-5";

/** One company: its details, managers, and recent activity (ADM-3, ADM-4, ADM-5). */
export default async function CompanyPage({ params }: PageProps<"/admin/companies/[id]">) {
  await requireRole("system_admin");

  const { id } = await params;
  if (!z.guid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [companyResult, managersResult, activityResult] = await Promise.all([
    supabase.rpc("get_admin_companies", { p_company_id: id }).maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, deactivated_at, created_at")
      .eq("company_id", id)
      .eq("role", "manager")
      .order("created_at", { ascending: true }),
    supabase
      .from("activity_logs")
      .select(ACTIVITY_COLUMNS)
      .eq("company_id", id)
      .order("created_at", { ascending: false })
      .limit(RECENT_ACTIVITY),
  ]);
  if (companyResult.error) throw new Error(`Could not load the company: ${companyResult.error.message}`);
  if (managersResult.error) throw new Error(`Could not load the managers: ${managersResult.error.message}`);
  if (activityResult.error) throw new Error(`Could not load the activity: ${activityResult.error.message}`);

  const company = companyResult.data;
  if (!company) notFound();

  // Active managers first, then the deactivated ones (decision 13).
  const managers = [...managersResult.data].sort(
    (a, b) => Number(a.deactivated_at !== null) - Number(b.deactivated_at !== null),
  );
  const atLimit = company.manager_count >= MAX_MANAGERS;
  const workingDays = formatWeekdays(company.working_days);
  const workingHours =
    company.work_start && company.work_end
      ? `${formatTimeOfDay(company.work_start)}–${formatTimeOfDay(company.work_end)}`
      : null;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Dashboard
          </Link>
        }
        title={company.name}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <CodeTag code={company.company_code} />
            <span className="tabular-nums">Created {formatDate(company.created_at)}</span>
          </span>
        }
        actions={
          <>
            <CompanyFormDialog
              mode="edit"
              trigger="page"
              companyId={company.id}
              initialValues={companyToValues(company)}
            />
            <DeleteCompanyButton
              companyId={company.id}
              name={company.name}
              managerCount={company.manager_count}
              technicianCount={company.technician_count}
            />
          </>
        }
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <section aria-labelledby="details-heading" className={cn(SURFACE, "p-5 sm:p-6 lg:col-span-2")}>
          <h2 id="details-heading" className="text-lg font-semibold text-foreground">
            Company details
          </h2>
          <dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <Detail label="Industry">{company.industry}</Detail>
            <Detail label="Country">{countryName(company.country_code)}</Detail>
            <Detail label="City">{company.city}</Detail>
            <Detail label="Address">{company.address}</Detail>
            <Detail label="Phone">
              <span className="tabular-nums">{company.phone}</span>
            </Detail>
            <Detail label="Email">{company.email}</Detail>
            <Detail label="Working days">{workingDays ?? <NotSet />}</Detail>
            <Detail label="Working hours">
              {workingHours ? <span className="tabular-nums">{workingHours}</span> : <NotSet />}
            </Detail>
          </dl>
        </section>

        <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <StatCard
            icon="managers"
            label="Active managers"
            value={company.manager_count}
            detail={`of ${MAX_MANAGERS}`}
          />
          <StatCard icon="technicians" label="Active technicians" value={company.technician_count} />
        </div>
      </div>

      <section aria-labelledby="managers-heading" className={cn(SURFACE, "mt-6 overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
          <div>
            <h2 id="managers-heading" className="text-lg font-semibold text-foreground">
              Managers
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {atLimit
                ? `This company has ${MAX_MANAGERS} active managers, the most allowed. Deactivate one to add another.`
                : `${pluralize(company.manager_count, "active manager")}. A company can have up to ${MAX_MANAGERS}.`}
            </p>
          </div>
          <AddManagerDialog companyId={company.id} disabled={atLimit} variant="outline" />
        </div>
        {managers.length > 0 ? (
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow className="border-border bg-muted/70 hover:bg-muted/70">
                <TableHead className={HEAD}>Manager</TableHead>
                <TableHead className={HEAD}>Phone</TableHead>
                <TableHead className={HEAD}>Status</TableHead>
                <TableHead className={HEAD}>Added</TableHead>
                <TableHead className={`${HEAD} text-right`}>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {managers.map((manager) => {
                const deactivated = manager.deactivated_at !== null;
                return (
                  <TableRow key={manager.id} className="border-border hover:bg-muted/40">
                    <TableCell className={`${CELL} max-w-80 whitespace-normal`}>
                      <div className="flex items-center gap-3">
                        <UserAvatar name={manager.full_name} />
                        <div className="min-w-0">
                          <p className="font-semibold wrap-anywhere text-foreground">{manager.full_name}</p>
                          <p className="text-xs wrap-anywhere text-muted-foreground">{manager.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className={`${CELL} text-foreground tabular-nums`}>
                      {manager.phone ?? <NotSet />}
                    </TableCell>
                    <TableCell className={CELL}>
                      <AccountStatusTag deactivated={deactivated} />
                    </TableCell>
                    <TableCell className={`${CELL} text-muted-foreground tabular-nums`}>
                      {formatDate(manager.created_at)}
                    </TableCell>
                    <TableCell className={CELL}>
                      {!deactivated && <ManagerActions userId={manager.id} name={manager.full_name} />}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            icon="managers"
            title="No managers yet"
            description="Add a manager so this company can use Workdeck."
            className="border-t border-border"
          />
        )}
      </section>

      <section aria-labelledby="activity-heading" className={cn(SURFACE, "mt-6 overflow-hidden")}>
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
          <div>
            <h2 id="activity-heading" className="text-lg font-semibold text-foreground">
              Recent activity
            </h2>
            <p className="mt-0.5 text-sm text-muted-foreground">
              The last {RECENT_ACTIVITY} entries for this company.
            </p>
          </div>
          <ButtonLink href={`/admin/activity?company=${company.id}`} className="h-9 bg-card">
            View all activity
            <ArrowRight data-icon="inline-end" />
          </ButtonLink>
        </div>
        {activityResult.data.length > 0 ? (
          <ActivityTable entries={activityResult.data} showCompany={false} />
        ) : (
          <EmptyState icon="activity" title="No activity yet" className="border-t border-border" />
        )}
      </section>
    </>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm wrap-anywhere text-foreground">{children}</dd>
    </div>
  );
}

function NotSet() {
  return <span className="text-muted-foreground">Not set</span>;
}
