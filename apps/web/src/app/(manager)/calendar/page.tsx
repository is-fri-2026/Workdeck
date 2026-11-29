import type { Metadata } from "next";
import { z } from "zod";
import { PageHeader } from "@/components/admin/page-header";
import { CalendarShell, type TechnicianRow } from "@/components/manager/calendar/calendar-shell";
import { CalendarToolbar } from "@/components/manager/calendar/calendar-toolbar";
import { OrderDetailsContent, OrderNotFound } from "@/components/manager/order-details";
import { OrderDetailsPane } from "@/components/manager/order-details-pane";
import { loadWorkHours } from "@/lib/ai/agent";
import { requireRole } from "@/lib/auth";
import {
  calendarRange,
  parseCalendarDate,
  parseCalendarView,
  type CalendarBreak,
  type CalendarEntry,
  type OrderSummary,
} from "@/lib/calendar";
import { AVAILABILITY_LABELS, type AvailabilityState } from "@/lib/labels";
import { mergeSpecializations } from "@/lib/specializations";
import { createClient } from "@/lib/supabase/server";
import { todayString } from "@/lib/time";
import { loadOrderDetails } from "../orders/order-details";

export const metadata: Metadata = {
  title: "Calendar · Workdeck",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** At demo scale one page of technicians is enough (A-30). */
const TECHNICIAN_LIMIT = 50;

const AVAILABILITY_STATES = Object.keys(AVAILABILITY_LABELS) as AvailabilityState[];

function param(raw: string | string[] | undefined): string {
  return typeof raw === "string" ? raw : "";
}

export default async function CalendarPage({ searchParams }: Props) {
  const query = await searchParams;
  const profile = await requireRole("manager");
  const supabase = await createClient();
  const companyId = profile.company_id ?? "";

  const now = new Date();
  const today = todayString(now);
  const view = parseCalendarView(param(query.view));
  const date = parseCalendarDate(param(query.date), now);
  const search = param(query.q).trim();
  const availabilityParam = param(query.availability);
  const availability = (AVAILABILITY_STATES as string[]).includes(availabilityParam)
    ? (availabilityParam as AvailabilityState)
    : undefined;
  const specialization = param(query.specialization).trim();
  const orderParam = param(query.order);
  const selectedId = z.uuid().safeParse(orderParam).success ? orderParam : undefined;
  const range = calendarRange(view, date);

  const [entriesResult, breaksResult, unassignedResult, rowsResult, workloadResult, workHours, teamResult, details] =
    await Promise.all([
      supabase.rpc("get_calendar_entries", { p_from: range.from, p_to: range.to }),
      // Breaks that overlap the range, read through RLS (MGR-15). An open break has no end yet.
      supabase
        .from("technician_breaks")
        .select("id, technician_id, work_order_id, started_at, ended_at")
        .eq("company_id", companyId)
        .lt("started_at", range.to)
        .or(`ended_at.is.null,ended_at.gt."${range.from}"`)
        .order("started_at"),
      // Every new order, whatever the visible range (A-64).
      supabase
        .from("work_orders")
        .select(
          "id, order_code, job_title, client_name, client_address, category, priority, status, scheduled_start, scheduled_end, estimated_minutes",
        )
        .eq("company_id", companyId)
        .eq("status", "new")
        .order("priority")
        .order("scheduled_start"),
      supabase.rpc("get_team_technicians", {
        p_day_from: range.from,
        p_day_to: range.to,
        p_search: search || undefined,
        p_availability: availability,
        p_specialization: specialization || undefined,
        p_limit: TECHNICIAN_LIMIT,
      }),
      supabase.rpc("get_technician_workload", { p_from: range.from, p_to: range.to }),
      loadWorkHours(supabase, companyId),
      // Every active technician, for the assign popover, the Edit sheet and the specialization filter.
      supabase
        .from("profiles")
        .select("id, full_name, specializations")
        .eq("company_id", companyId)
        .eq("role", "technician")
        .is("deactivated_at", null)
        .order("full_name"),
      selectedId ? loadOrderDetails(selectedId) : Promise.resolve(null),
    ]);

  const workload = new Map((workloadResult.data ?? []).map((row) => [row.technician_id, row]));
  const rows: TechnicianRow[] = (rowsResult.data ?? []).map((row) => ({
    id: row.id,
    name: row.full_name,
    specializations: row.specializations ?? [],
    availability: row.availability,
    scheduledMinutes: workload.get(row.id)?.scheduled_minutes ?? 0,
    orderCount: workload.get(row.id)?.order_count ?? 0,
  }));

  const entries: CalendarEntry[] = (entriesResult.data ?? []).map((row) => ({
    id: row.id,
    orderCode: row.order_code,
    jobTitle: row.job_title,
    clientName: row.client_name,
    clientAddress: row.client_address,
    category: row.category,
    priority: row.priority,
    status: row.status,
    scheduledStart: row.scheduled_start,
    scheduledEnd: row.scheduled_end,
    estimatedMinutes: row.estimated_minutes,
    technicianId: row.technician_id,
    confirmation: row.confirmation,
    workState: row.work_state,
    startedAt: row.started_at ?? null,
    finishedAt: row.finished_at ?? null,
    enteredByManager: row.entered_by_manager,
  }));

  const breaks: CalendarBreak[] = (breaksResult.data ?? []).map((row) => ({
    id: row.id,
    technicianId: row.technician_id,
    workOrderId: row.work_order_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
  }));

  const unassigned: OrderSummary[] = (unassignedResult.data ?? []).map((row) => ({
    id: row.id,
    orderCode: row.order_code ?? "",
    jobTitle: row.job_title,
    clientName: row.client_name,
    clientAddress: row.client_address,
    category: row.category,
    priority: row.priority,
    status: row.status,
    scheduledStart: row.scheduled_start,
    scheduledEnd: row.scheduled_end,
    estimatedMinutes: row.estimated_minutes ?? 0,
  }));

  const team = teamResult.data ?? [];
  const technicians = team.map((row) => ({ id: row.id, name: row.full_name }));
  const specializations = mergeSpecializations(team.flatMap((row) => row.specializations ?? []));

  const loadFailed = [entriesResult, breaksResult, unassignedResult, rowsResult, workloadResult].some(
    (result) => result.error,
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Calendar"
        description="Plan and assign work orders. Drag an order onto a technician to schedule it."
        actions={
          <CalendarToolbar
            view={view}
            date={date}
            today={today}
            keep={{ q: search, availability, specialization, order: orderParam }}
          />
        }
      />

      <CalendarShell
        view={view}
        date={date}
        today={today}
        nowIso={now.toISOString()}
        days={range.days}
        rows={rows}
        technicians={technicians}
        entries={entries}
        breaks={breaks}
        unassigned={unassigned}
        workHours={workHours}
        filters={{ search, availability: availability ?? "", specialization, specializations }}
        loadFailed={loadFailed}
        panel={
          orderParam ? (
            <OrderDetailsPane>
              {details ? (
                <OrderDetailsContent key={details.id} details={details} technicians={technicians} />
              ) : (
                <OrderNotFound />
              )}
            </OrderDetailsPane>
          ) : null
        }
      />
    </div>
  );
}
