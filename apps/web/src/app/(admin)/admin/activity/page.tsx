import type { Metadata } from "next";
import { z } from "zod";
import { ACTIVITY_COLUMNS, ActivityTable } from "@/components/admin/activity-table";
import { EmptyState } from "@/components/admin/empty-state";
import { ListFilters } from "@/components/admin/list-filters";
import { PageHeader } from "@/components/admin/page-header";
import { SURFACE } from "@/components/admin/styles";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { requireRole } from "@/lib/auth";
import { Constants } from "@/lib/database.types";
import { ACTIVITY_ACTION_LABELS, pluralize, type ActivityAction } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/admin/button-link";

export const metadata: Metadata = {
  title: "Activity · Workdeck",
};

const PAGE_SIZE = 50; // P-4
const ACTIONS = Constants.public.Enums.activity_action;

function readAction(value: unknown): ActivityAction | null {
  return ACTIONS.find((action) => action === value) ?? null;
}

function readPage(value: unknown): number {
  const page = typeof value === "string" ? Number.parseInt(value, 10) : 1;
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/** Who did what, when, and in which company, newest first (P-1, decision 22). */
export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  await requireRole("system_admin");

  const params = await searchParams;
  const companyId = z.uuid().safeParse(params.company).success ? (params.company as string) : null;
  const action = readAction(params.action);
  const page = readPage(params.page);
  const from = (page - 1) * PAGE_SIZE;

  const supabase = await createClient();
  let query = supabase
    .from("activity_logs")
    .select(ACTIVITY_COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (companyId) query = query.eq("company_id", companyId);
  if (action) query = query.eq("action", action);

  const [entriesResult, companiesResult] = await Promise.all([
    query,
    supabase.from("companies").select("id, name, company_code").order("name"),
  ]);
  // A page past the end is not an error for the visitor. It shows as empty.
  const pastTheEnd = entriesResult.error?.code === "PGRST103";
  if (entriesResult.error && !pastTheEnd) {
    throw new Error(`Could not load the activity: ${entriesResult.error.message}`);
  }
  if (companiesResult.error) throw new Error(`Could not load the companies: ${companiesResult.error.message}`);

  const entries = entriesResult.data ?? [];
  const total = entriesResult.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = companyId !== null || action !== null;

  const companyOptions = [
    { value: "all", label: "All companies" },
    ...companiesResult.data.map((company) => ({
      value: company.id,
      label: `${company.name} · ${company.company_code}`,
    })),
  ];
  const actionOptions = [
    { value: "all", label: "All actions" },
    ...ACTIONS.map((value) => ({ value, label: ACTIVITY_ACTION_LABELS[value] })),
  ];

  function pageHref(target: number) {
    const query = new URLSearchParams();
    if (companyId) query.set("company", companyId);
    if (action) query.set("action", action);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `/admin/activity?${text}` : "/admin/activity";
  }

  return (
    <>
      <PageHeader
        title="Activity"
        description="Who did what, when, and in which company. Newest first."
      />

      <div className={cn(SURFACE, "mt-6 p-4 sm:p-5")}>
        <ListFilters
          resetParams={["page"]}
          selects={[
            {
              param: "company",
              label: "Company",
              value: companyId ?? "all",
              defaultValue: "all",
              options: companyOptions,
            },
            {
              param: "action",
              label: "Action",
              value: action ?? "all",
              defaultValue: "all",
              options: actionOptions,
            },
          ]}
        />
      </div>

      <div className={cn(SURFACE, "mt-4 overflow-hidden")}>
        {entries.length > 0 ? (
          <>
            <ActivityTable entries={entries} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
              <p className="text-sm text-muted-foreground tabular-nums">
                Showing {from + 1}–{from + entries.length} of {pluralize(total, "entry")}
              </p>
              {pageCount > 1 && (
                <Pagination className="mx-0 w-auto justify-end">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href={pageHref(page - 1)}
                        aria-disabled={page === 1}
                        className={cn(page === 1 && "pointer-events-none opacity-50")}
                      />
                    </PaginationItem>
                    {pageNumbers(page, pageCount).map((number, index) =>
                      number === null ? (
                        <PaginationItem key={`gap-${index}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={number}>
                          <PaginationLink
                            href={pageHref(number)}
                            isActive={number === page}
                            className="tabular-nums"
                          >
                            {number}
                          </PaginationLink>
                        </PaginationItem>
                      ),
                    )}
                    <PaginationItem>
                      <PaginationNext
                        href={pageHref(page + 1)}
                        aria-disabled={page === pageCount}
                        className={cn(page === pageCount && "pointer-events-none opacity-50")}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              )}
            </div>
          </>
        ) : pastTheEnd || (page > 1 && total > 0) ? (
          <EmptyState
            icon="activity"
            title="This page is empty"
            description="The log has fewer pages than that."
            action={
              <ButtonLink href={pageHref(1)} className="h-9 bg-card">
                Go to the first page
              </ButtonLink>
            }
          />
        ) : filtered ? (
          <EmptyState
            icon="search"
            title="No entries match"
            description="Try another company or action, or clear the filters."
            action={
              <ButtonLink href="/admin/activity" className="h-9 bg-card">
                Clear filters
              </ButtonLink>
            }
          />
        ) : (
          <EmptyState
            icon="activity"
            title="No activity yet"
            description="Company changes, manager accounts, and manager sign-ins appear here."
          />
        )}
      </div>
    </>
  );
}

/** Page numbers with gaps: 1 … 4 5 6 … 12. null marks a gap. */
function pageNumbers(current: number, count: number): (number | null)[] {
  const pages = new Set([1, count, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= count).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  for (const page of sorted) {
    const previous = result[result.length - 1];
    if (typeof previous === "number" && page - previous > 1) result.push(null);
    result.push(page);
  }
  return result;
}
