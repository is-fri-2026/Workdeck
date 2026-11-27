-- Workdeck: Manager dashboard. The dashboard numbers and completed orders per
-- day, plus the order list filters the dashboard links to: status groups,
-- priority, finish day, and an earliest-first sort.
-- Source: docs/DB.md section 8.5; PRD A-3, A-42 to A-45;
-- apps/web/tasks/006-MANAGER-DASHBOARD.TODO.md.

-- ----------------------------------------------------------------------
-- 8.5 get_manager_dashboard (MGR-1, A-1, A-3, A-42)
-- One row. Urgent and active ignore the range. Completed and average use
-- completed orders that finished in the range. Cancelled never counts (AC-10).
-- ----------------------------------------------------------------------

create or replace function public.get_manager_dashboard(
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  urgent_open integer,
  active integer,
  completed integer,
  average_duration_seconds integer
)
language sql stable security invoker
set search_path = ''
as $$
  select
    (count(*) filter (
      where wo.priority = 'urgent'
        and wo.status in ('new', 'waiting', 'scheduled', 'in_progress')
    ))::integer,
    (count(*) filter (
      where wo.status in ('waiting', 'scheduled', 'in_progress')
    ))::integer,
    (count(*) filter (
      where wo.status = 'completed'
        and wo.finished_at >= p_from
        and wo.finished_at < p_to
    ))::integer,
    (round(avg(wo.duration_seconds) filter (
      where wo.status = 'completed'
        and wo.finished_at >= p_from
        and wo.finished_at < p_to
    )))::integer
  from public.work_orders wo
  where wo.company_id = (select private.managed_company_id());
$$;

-- ----------------------------------------------------------------------
-- 8.5 get_manager_daily_completed (A-43): completed orders and their mean
-- order duration per Ljubljana day of finished_at. Empty days have no row.
-- ----------------------------------------------------------------------

create or replace function public.get_manager_daily_completed(
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  day date,
  completed_orders integer,
  average_duration_seconds integer
)
language sql stable security invoker
set search_path = ''
as $$
  select
    (wo.finished_at at time zone private.app_timezone())::date,
    count(*)::integer,
    (round(avg(wo.duration_seconds)))::integer
  from public.work_orders wo
  where wo.company_id = (select private.managed_company_id())
    and wo.status = 'completed'
    and wo.finished_at >= p_from
    and wo.finished_at < p_to
  group by 1
  order by 1;
$$;

-- ----------------------------------------------------------------------
-- 8.5 Company order list and status counts (MGR-5, A-38, A-44, A-45).
-- The signatures change, so the old functions are dropped first.
-- ----------------------------------------------------------------------

drop function public.get_work_orders(text, public.order_status, timestamptz, timestamptz, integer, integer);
drop function public.get_work_order_counts(text, timestamptz, timestamptz);

create function public.get_work_orders(
  p_search text default null,
  p_statuses public.order_status[] default null,
  p_priority public.order_priority default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_finished_from timestamptz default null,
  p_finished_to timestamptz default null,
  p_sort text default 'newest',
  p_limit integer default 10,
  p_offset integer default 0
)
returns table (
  id uuid,
  order_code text,
  job_title text,
  client_name text,
  client_address text,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  estimated_minutes integer,
  status public.order_status,
  priority public.order_priority,
  category public.order_category,
  technician_names text[],
  total_count integer
)
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_search text;
  v_statuses public.order_status[];
  v_earliest boolean;
begin
  v_company_id := (select private.managed_company_id());
  if v_company_id is null then
    return;
  end if;

  v_search := nullif(lower(btrim(p_search)), '');
  v_statuses := case when cardinality(p_statuses) > 0 then p_statuses end;
  v_earliest := coalesce(p_sort, 'newest') = 'earliest';

  return query
  select
    wo.id, wo.order_code, wo.job_title, wo.client_name, wo.client_address,
    wo.scheduled_start, wo.scheduled_end, wo.estimated_minutes,
    wo.status, wo.priority, wo.category,
    coalesce(team.names, '{}'::text[]),
    (count(*) over ())::integer
  from public.work_orders wo
  left join lateral (
    select array_agg(p.full_name order by ot.assigned_at, p.full_name) as names
    from public.order_technicians ot
    join public.profiles p on p.id = ot.technician_id
    where ot.work_order_id = wo.id
  ) team on true
  where wo.company_id = v_company_id
    and (
      v_search is null
      or strpos(lower(wo.order_code), v_search) > 0
      or strpos(lower(wo.job_title), v_search) > 0
      or strpos(lower(wo.client_name), v_search) > 0
      or strpos(lower(wo.client_address), v_search) > 0
    )
    and (v_statuses is null or wo.status = any (v_statuses))
    and (p_priority is null or wo.priority = p_priority)
    and (p_from is null or wo.scheduled_start >= p_from)
    and (p_to is null or wo.scheduled_start < p_to)
    and (p_finished_from is null or wo.finished_at >= p_finished_from)
    and (p_finished_to is null or wo.finished_at < p_finished_to)
  order by
    case when v_earliest then wo.scheduled_start end asc,
    case when not v_earliest then wo.scheduled_start end desc,
    wo.id
  limit greatest(1, least(coalesce(p_limit, 10), 50))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

create function public.get_work_order_counts(
  p_search text default null,
  p_priority public.order_priority default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_finished_from timestamptz default null,
  p_finished_to timestamptz default null
)
returns table (status public.order_status, order_count integer)
language sql stable security invoker
set search_path = ''
as $$
  with params as (
    select nullif(lower(btrim(p_search)), '') as q
  )
  select wo.status, count(*)::integer
  from public.work_orders wo
  cross join params
  where wo.company_id = (select private.managed_company_id())
    and (
      params.q is null
      or strpos(lower(wo.order_code), params.q) > 0
      or strpos(lower(wo.job_title), params.q) > 0
      or strpos(lower(wo.client_name), params.q) > 0
      or strpos(lower(wo.client_address), params.q) > 0
    )
    and (p_priority is null or wo.priority = p_priority)
    and (p_from is null or wo.scheduled_start >= p_from)
    and (p_to is null or wo.scheduled_start < p_to)
    and (p_finished_from is null or wo.finished_at >= p_finished_from)
    and (p_finished_to is null or wo.finished_at < p_finished_to)
  group by wo.status
  order by wo.status;
$$;

revoke all on function
  public.get_manager_dashboard(timestamptz, timestamptz),
  public.get_manager_daily_completed(timestamptz, timestamptz),
  public.get_work_orders(text, public.order_status[], public.order_priority, timestamptz,
    timestamptz, timestamptz, timestamptz, text, integer, integer),
  public.get_work_order_counts(text, public.order_priority, timestamptz, timestamptz,
    timestamptz, timestamptz)
from public, anon, service_role;
grant execute on function
  public.get_manager_dashboard(timestamptz, timestamptz),
  public.get_manager_daily_completed(timestamptz, timestamptz),
  public.get_work_orders(text, public.order_status[], public.order_priority, timestamptz,
    timestamptz, timestamptz, timestamptz, text, integer, integer),
  public.get_work_order_counts(text, public.order_priority, timestamptz, timestamptz,
    timestamptz, timestamptz)
to authenticated;
