import type { Metadata } from "next";
import Link from "next/link";
import { AddManagerDialog, type CompanyChoice } from "@/components/admin/add-manager-dialog";
import { EmptyState } from "@/components/admin/empty-state";
import { ListFilters } from "@/components/admin/list-filters";
import { ManagerActions } from "@/components/admin/manager-actions";
import { PageHeader } from "@/components/admin/page-header";
import { SURFACE } from "@/components/admin/styles";
import { AccountStatusTag } from "@/components/admin/tags";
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
import { pluralize } from "@/lib/labels";
import { MAX_MANAGERS } from "@/lib/schemas/company";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/admin/button-link";

export const metadata: Metadata = {
  title: "Managers · Workdeck",
};

const STATUS_FILTERS = ["all", "active", "deactivated"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

const HEAD = "h-11 px-4 text-[13px] font-semibold text-muted-foreground first:pl-5 last:pr-5";
const CELL = "px-4 py-3.5 align-middle first:pl-5 last:pr-5";

type ManagerRow = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  deactivated_at: string | null;
  created_at: string;
  company: { id: string; name: string; company_code: string | null } | null;
};

/** Every manager in every company (decision 19), newest first. */
export default async function ManagersPage({ searchParams }: PageProps<"/admin/managers">) {
  await requireRole("system_admin");

  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status: StatusFilter = STATUS_FILTERS.find((value) => value === params.status) ?? "all";

  const supabase = await createClient();
  const [managersResult, companiesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, deactivated_at, created_at, company:companies(id, name, company_code)")
      .eq("role", "manager")
      .order("created_at", { ascending: false }),
    supabase.rpc("get_admin_companies"),
  ]);
  if (managersResult.error) throw new Error(`Could not load the managers: ${managersResult.error.message}`);
  if (companiesResult.error) throw new Error(`Could not load the companies: ${companiesResult.error.message}`);

  // Demo scale, with no pagination (P-4), so the list is filtered here.
  const needle = search.toLowerCase();
  const managers: ManagerRow[] = managersResult.data.filter((manager) => {
    const deactivated = manager.deactivated_at !== null;
    if (status === "active" && deactivated) return false;
    if (status === "deactivated" && !deactivated) return false;
    return (
      needle === "" ||
      manager.full_name.toLowerCase().includes(needle) ||
      manager.email.toLowerCase().includes(needle)
    );
  });

  const companies: CompanyChoice[] = companiesResult.data
    .map((company) => ({
      id: company.id,
      name: company.name,
      code: company.company_code,
      activeManagers: company.manager_count,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "en") || a.code.localeCompare(b.code));
  const canAdd = companies.some((company) => company.activeManagers < MAX_MANAGERS);
  const filtered = search !== "" || status !== "all";
  const total = managersResult.data.length;

  return (
    <>
      <PageHeader
        title="Managers"
        description="Every manager in every company. Add managers, reset their passwords, or deactivate them."
        actions={<AddManagerDialog companies={companies} disabled={!canAdd} />}
      />
      {!canAdd && (
        <p className="mt-3 text-sm text-muted-foreground">
          {companies.length === 0
            ? "Add a company first. Managers always belong to a company."
            : `Every company already has ${MAX_MANAGERS} active managers.`}
        </p>
      )}

      <ListFilters
        className="mt-6"
        search={{
          param: "q",
          value: search,
          label: "Search managers",
          placeholder: "Search by name or email",
        }}
        selects={[
          {
            param: "status",
            label: "Status",
            value: status,
            defaultValue: "all",
            options: [
              { value: "all", label: "All managers" },
              { value: "active", label: "Active" },
              { value: "deactivated", label: "Deactivated" },
            ],
          },
        ]}
      />

      <div className={cn(SURFACE, "mt-4 overflow-hidden")}>
        {managers.length > 0 ? (
          <>
            <ManagerTable managers={managers} />
            <p className="border-t border-border px-5 py-3 text-sm text-muted-foreground tabular-nums" aria-live="polite">
              {filtered ? `${managers.length} of ${pluralize(total, "manager")}` : pluralize(total, "manager")}
            </p>
          </>
        ) : filtered ? (
          <EmptyState
            icon="search"
            title="No managers match"
            description="Try another name or email, or clear the filters."
            action={
              <ButtonLink href="/admin/managers" className="h-9 bg-card">
                Clear filters
              </ButtonLink>
            }
          />
        ) : (
          <EmptyState
            icon="managers"
            title="No managers yet"
            description="Managers are added with a new company, or to an existing company here."
          />
        )}
      </div>
    </>
  );
}

function ManagerTable({ managers }: { managers: ManagerRow[] }) {
  return (
    <Table className="min-w-[1000px]">
      <TableHeader>
        <TableRow className="border-border bg-muted/70 hover:bg-muted/70">
          <TableHead className={HEAD}>Manager</TableHead>
          <TableHead className={HEAD}>Phone</TableHead>
          <TableHead className={HEAD}>Company</TableHead>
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
              <TableCell className={`${CELL} max-w-72 whitespace-normal`}>
                <div className="flex items-center gap-3">
                  <UserAvatar name={manager.full_name} />
                  <div className="min-w-0">
                    <p className="font-semibold wrap-anywhere text-foreground">{manager.full_name}</p>
                    <p className="text-xs wrap-anywhere text-muted-foreground">{manager.email}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell className={`${CELL} text-foreground tabular-nums`}>
                {manager.phone ?? <span className="text-muted-foreground">Not set</span>}
              </TableCell>
              <TableCell className={`${CELL} max-w-64 whitespace-normal`}>
                {manager.company ? (
                  <>
                    <Link
                      href={`/admin/companies/${manager.company.id}`}
                      className="rounded-sm font-medium wrap-anywhere text-foreground outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {manager.company.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      {manager.company.company_code}
                    </p>
                  </>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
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
  );
}
