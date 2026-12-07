-- TEC-13: technician statistics (docs/db.md 8.5).
-- No new tables, so no RLS changes. Both functions are security invoker and read only the
-- caller's own rows: identity comes from private.active_technician_id() (null for non-technicians).

create or replace function public.get_my_statistics(p_from timestamptz, p_to timestamptz)
returns table (completed_orders integer, work_seconds bigint, average_work_seconds integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (count(*) filter (where wo.status = 'completed'))::integer,
    coalesce(sum(ot.work_seconds), 0)::bigint,
    round(avg(ot.work_seconds) filter (where wo.status = 'completed'))::integer
  from public.order_technicians ot
  join public.work_orders wo on wo.id = ot.work_order_id
  where ot.technician_id = (select private.active_technician_id())
    and ot.work_state = 'finished'
    and ot.finished_at >= p_from
    and ot.finished_at < p_to;
$$;

create or replace function public.get_my_weekly_completed(p_weeks integer default 12)
returns table (week_start date, completed_orders integer)
language sql
stable
security invoker
set search_path = ''
as $$
  with weeks as (
    select (date_trunc('week', now() at time zone private.app_timezone())::date - (7 * g))::date as week_start
    from generate_series(0, greatest(p_weeks, 1) - 1) as g
  ),
  done as (
    select date_trunc('week', ot.finished_at at time zone private.app_timezone())::date as week_start,
           count(*)::integer as completed_orders
    from public.order_technicians ot
    join public.work_orders wo on wo.id = ot.work_order_id
    where ot.technician_id = (select private.active_technician_id())
      and ot.work_state = 'finished'
      and wo.status = 'completed'
    group by 1
  )
  select w.week_start, coalesce(d.completed_orders, 0)
  from weeks w
  left join done d on d.week_start = w.week_start
  order by w.week_start;
$$;

revoke all on function public.get_my_statistics(timestamptz, timestamptz) from public, anon;
revoke all on function public.get_my_weekly_completed(integer) from public, anon;
grant execute on function public.get_my_statistics(timestamptz, timestamptz) to authenticated;
grant execute on function public.get_my_weekly_completed(integer) to authenticated;
