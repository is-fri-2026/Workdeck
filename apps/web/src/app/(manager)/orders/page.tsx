import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ButtonLink } from "@/components/admin/button-link";
import { EmptyState } from "@/components/admin/empty-state";
import { ListFilters } from "@/components/admin/list-filters";
import { PageHeader } from "@/components/admin/page-header";
import { SURFACE } from "@/components/admin/styles";
import { CreateOrderSheet } from "@/components/manager/create-order-sheet";
import { OrderDateFilter } from "@/components/manager/order-date-filter";
import { OrderDetailsContent, OrderNotFound } from "@/components/manager/order-details";
import { OrderDetailsPane } from "@/components/manager/order-details-pane";
import { OrderStatusTabs } from "@/components/manager/order-status-tabs";
import { TeamPagination } from "@/components/manager/team-pagination";
import { WorkOrdersTable, type WorkOrderRow } from "@/components/manager/work-orders-table";
import { requireRole } from "@/lib/auth";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { dayStartIso, nextDayStartIso, todayString } from "@/lib/time";
import { loadOrderDetails } from "./order-details";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const PAGE_SIZE = 10;

export const metadata: Metadata = {
  title: "Work orders · Workdeck",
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

/** A link to /orders that keeps only the parameters that have a value. */
function ordersHref(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `/orders?${query}` : "/orders";
}

export default async function OrdersPage({ searchParams }: Props) {
  const query = await searchParams;
  const profile = await requireRole("manager");
  const supabase = await createClient();

  const search = param(query.q).trim();
  const status = oneOf<OrderStatus>(param(query.status), ORDER_STATUSES);
  const from = dayParam(query.from);
  const to = dayParam(query.to);
  const page = Math.max(1, parseInt(param(query.page) || "1", 10) || 1);
  const orderParam = param(query.order);
  const selectedId = z.uuid().safeParse(orderParam).success ? orderParam : undefined;

  const p_from = from ? dayStartIso(from) : undefined;
  const p_to = to ? nextDayStartIso(to) : undefined;

  const [ordersResult, countsResult, techniciansResult, details] = await Promise.all([
    supabase.rpc("get_work_orders", {
      p_search: search || undefined,
      p_status: status,
      p_from,
      p_to,
      p_limit: PAGE_SIZE,
      p_offset: (page - 1) * PAGE_SIZE,
    }),
    supabase.rpc("get_work_order_counts", { p_search: search || undefined, p_from, p_to }),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("company_id", profile.company_id ?? "")
      .eq("role", "technician")
      .is("deactivated_at", null)
      .order("full_name"),
    selectedId ? loadOrderDetails(selectedId) : Promise.resolve(null),
  ]);

  const orders = ordersResult.data ?? [];
  // A page past the end, such as after a filter narrowed the list, starts over.
  if (orders.length === 0 && page > 1) {
    redirect(ordersHref({ q: search, status, from, to, order: orderParam }));
  }

  const counts: Partial<Record<OrderStatus, number>> = {};
  for (const row of countsResult.data ?? []) counts[row.status] = row.order_count;

  const technicians = (techniciansResult.data ?? []).map((row) => ({ id: row.id, name: row.full_name }));
  const totalCount = orders[0]?.total_count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const firstShown = (currentPage - 1) * PAGE_SIZE + 1;
  const filtered = Boolean(search || status || from || to);

  const rows: WorkOrderRow[] = orders.map((order) => ({
    id: order.id,
    order_code: order.order_code,
    job_title: order.job_title,
    client_name: order.client_name,
    client_address: order.client_address,
    scheduled_start: order.scheduled_start,
    estimated_minutes: order.estimated_minutes,
    status: order.status,
    priority: order.priority,
    technician_names: order.technician_names,
    href: ordersHref({ q: search, status, from, to, page: page > 1 ? page : undefined, order: order.id }),
  }));

  const panelOpen = orderParam !== "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Work orders"
        description="Every work order of your company, newest appointment first. Select one to see the details."
        actions={
          <CreateOrderSheet
            technicians={technicians}
            today={todayString()}
            triggerLabel="New work order"
            showViewOrder
          />
        }
      />

      <div className="flex items-start gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <ListFilters
              className="min-w-0 flex-1 basis-72"
              resetParams={["page"]}
              search={{
                param: "q",
                value: search,
                label: "Search work orders",
                placeholder: "Search by order ID, job title, client, or address",
              }}
            />
            <OrderDateFilter from={from} to={to} />
          </div>

          <OrderStatusTabs
            counts={counts}
            active={status}
            keep={{ ...(search && { q: search }), ...(from && { from }), ...(to && { to }), ...(orderParam && { order: orderParam }) }}
          />

          <section className={SURFACE} aria-label="Work orders">
            {rows.length > 0 ? (
              <div className="overflow-x-auto">
                <WorkOrdersTable orders={rows} selectedId={selectedId} />
              </div>
            ) : (
              <EmptyState
                icon={filtered ? "search" : "activity"}
                title={filtered ? "No work orders match these filters." : "No work orders yet."}
                description={filtered ? "Try a different search or filter." : "Create the first one to see it here."}
                action={
                  filtered ? (
                    <ButtonLink href={ordersHref({ order: orderParam })} variant="outline" className="h-9 bg-card">
                      Clear filters
                    </ButtonLink>
                  ) : (
                    <CreateOrderSheet
                      technicians={technicians}
                      today={todayString()}
                      triggerLabel="New work order"
                      showViewOrder
                    />
                  )
                }
              />
            )}
          </section>

          {totalCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground tabular-nums">
                Showing {firstShown}–{firstShown + orders.length - 1} of {totalCount} orders
              </p>
              <TeamPagination currentPage={currentPage} totalPages={totalPages} className="mx-0 mt-0 w-auto" />
            </div>
          )}
        </div>

        {panelOpen && (
          <OrderDetailsPane>
            {details ? (
              <OrderDetailsContent key={details.id} details={details} technicians={technicians} />
            ) : (
              <OrderNotFound />
            )}
          </OrderDetailsPane>
        )}
      </div>
    </div>
  );
}
