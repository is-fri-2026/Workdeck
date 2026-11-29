import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ButtonLink } from "@/components/admin/button-link";
import { EmptyState } from "@/components/admin/empty-state";
import { ListFilters } from "@/components/admin/list-filters";
import { PageHeader } from "@/components/admin/page-header";
import { SURFACE } from "@/components/admin/styles";
import { TeamPagination } from "@/components/manager/team-pagination";
import { TechnicianOrdersTable } from "@/components/manager/technician-orders-table";
import { requireRole } from "@/lib/auth";
import {
  ORDER_CATEGORIES,
  ORDER_CATEGORY_LABELS,
  ORDER_PRIORITIES,
  ORDER_PRIORITY_LABELS,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  type OrderCategory,
  type OrderPriority,
  type OrderStatus,
} from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { dayStartIso, nextDayStartIso } from "@/lib/time";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const PAGE_SIZE = 20;

export const metadata: Metadata = {
  title: "Work orders · Team · Workdeck",
};

function param(raw: string | string[] | undefined): string {
  return typeof raw === "string" ? raw : "";
}

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | undefined {
  return (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

/** A "yyyy-MM-dd" date the database can use, or an empty string. */
function dayParam(raw: string | string[] | undefined): string {
  const value = param(raw);
  return dayStartIso(value) ? value : "";
}

export default async function TechnicianOrdersPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const profile = await requireRole("manager");
  const supabase = await createClient();

  const search = param(query.q).trim();
  const status = oneOf<OrderStatus>(param(query.status), ORDER_STATUSES);
  const priority = oneOf<OrderPriority>(param(query.priority), ORDER_PRIORITIES);
  const category = oneOf<OrderCategory>(param(query.category), ORDER_CATEGORIES);
  const from = dayParam(query.from);
  const to = dayParam(query.to);
  const page = Math.max(1, parseInt(param(query.page) || "1", 10) || 1);

  const [technicianResult, ordersResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("id", id)
      .eq("company_id", profile.company_id ?? "")
      .eq("role", "technician")
      .is("deactivated_at", null)
      .maybeSingle(),
    supabase.rpc("get_technician_orders", {
      p_technician_id: id,
      p_search: search || undefined,
      p_status: status,
      p_priority: priority,
      p_category: category,
      p_from: from ? dayStartIso(from) : undefined,
      p_to: to ? nextDayStartIso(to) : undefined,
      p_sort: "appointment",
      p_limit: PAGE_SIZE,
      p_offset: (page - 1) * PAGE_SIZE,
    }),
  ]);

  const technician = technicianResult.data;
  if (!technician) notFound();

  const orders = ordersResult.data ?? [];
  // A page past the end, such as after a filter narrowed the list, starts over.
  if (orders.length === 0 && page > 1) redirect(`/team/${id}/orders`);

  const totalCount = orders[0]?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const filtered = Boolean(search || status || priority || category || from || to);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Work orders"
        description={
          <>
            All orders of {technician.full_name}, newest appointment first.
            {totalCount > 0 && <span className="tabular-nums"> {totalCount} found.</span>}
          </>
        }
        eyebrow={
          <ButtonLink href={`/team/${technician.id}`} variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
            <ArrowLeft className="size-4" />
            Back to profile
          </ButtonLink>
        }
      />

      <ListFilters
        resetParams={["page"]}
        search={{
          param: "q",
          value: search,
          label: "Search work orders",
          placeholder: "Search by order ID, job title, or client",
        }}
        selects={[
          {
            param: "status",
            label: "Status",
            value: status ?? "all",
            defaultValue: "all",
            options: [
              { value: "all", label: "All statuses" },
              ...ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
            ],
          },
          {
            param: "priority",
            label: "Priority",
            value: priority ?? "all",
            defaultValue: "all",
            options: [
              { value: "all", label: "All priorities" },
              ...ORDER_PRIORITIES.map((value) => ({ value, label: ORDER_PRIORITY_LABELS[value] })),
            ],
          },
          {
            param: "category",
            label: "Category",
            value: category ?? "all",
            defaultValue: "all",
            options: [
              { value: "all", label: "All categories" },
              ...ORDER_CATEGORIES.map((value) => ({ value, label: ORDER_CATEGORY_LABELS[value] })),
            ],
          },
        ]}
        dates={{
          from: { param: "from", value: from, label: "Appointment from" },
          to: { param: "to", value: to, label: "Appointment to" },
        }}
      />

      <section className={SURFACE} aria-label="Work orders">
        {orders.length > 0 ? (
          <div className="overflow-x-auto">
            <TechnicianOrdersTable orders={orders} />
          </div>
        ) : (
          <EmptyState
            icon={filtered ? "search" : "activity"}
            title={filtered ? "No work orders match these filters." : "No work orders yet."}
            description={filtered ? "Try a different search or filter." : undefined}
            action={
              filtered ? (
                <ButtonLink href={`/team/${technician.id}/orders`} variant="outline" className="h-9 bg-card">
                  Clear filters
                </ButtonLink>
              ) : undefined
            }
          />
        )}
      </section>

      <TeamPagination currentPage={Math.min(page, totalPages)} totalPages={totalPages} />
    </div>
  );
}
