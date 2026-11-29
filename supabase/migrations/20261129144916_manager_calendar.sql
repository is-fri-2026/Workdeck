-- Workdeck: Manager calendar. One atomic write for scheduling from the
-- timeline (drop, move, reassign, resize, unassign), the calendar entries for a
-- range, and the technician workload (MGR-3).
-- Source: docs/DB.md sections 8.1, 8.2, 8.5; PRD MGR-3, MGR-14 to MGR-16,
-- A-57 to A-69; apps/web/tasks/008-MANAGER-CALENDAR.TODO.md.
-- No new tables, so no new RLS policies.

-- ----------------------------------------------------------------------
-- 8.2 schedule_work_order: the slot and the technicians in one write, only
-- before work starts (A-7, A-60). The technicians are diffed like
-- set_order_technicians. With nothing changed it writes and sends nothing.
-- ----------------------------------------------------------------------

create or replace function private.schedule_work_order(
  p_order_id uuid,
  p_scheduled_start timestamptz,
  p_estimated_minutes integer,
  p_technician_ids uuid[]
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_actor uuid;
  v_order public.work_orders;
  v_ids uuid[];
  v_current uuid[];
  v_new uuid[];
  v_removed uuid[];
  v_staying uuid[];
  v_end timestamptz;
  v_time_changed boolean;
begin
  v_company_id := private.managed_company_id();
  v_actor := auth.uid();
  if v_company_id is null or v_actor is null then
    raise exception 'not_authorized';
  end if;

  select * into v_order
  from public.work_orders wo
  where wo.id = p_order_id and wo.company_id = v_company_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;

  if v_order.status not in ('new', 'waiting', 'scheduled') then
    raise exception 'invalid_order_state';
  end if;

  if p_scheduled_start is null
    or p_estimated_minutes is null
    or p_estimated_minutes not between 15 and 480 then
    raise exception 'invalid_input';
  end if;

  -- A repeated technician counts once.
  select coalesce(array_agg(distinct t.id), '{}')
  into v_ids
  from unnest(coalesce(p_technician_ids, '{}')) as t(id)
  where t.id is not null;

  if cardinality(v_ids) > 0 and (
    select count(*)
    from public.profiles p
    where p.id = any (v_ids)
      and p.company_id = v_company_id
      and p.role = 'technician'
      and p.deactivated_at is null
  ) <> cardinality(v_ids) then
    raise exception 'invalid_technician';
  end if;

  v_end := p_scheduled_start + make_interval(mins => p_estimated_minutes);
  v_time_changed := v_order.scheduled_start <> p_scheduled_start
    or v_order.scheduled_end <> v_end;

  select coalesce(array_agg(ot.technician_id), '{}')
  into v_current
  from public.order_technicians ot
  where ot.work_order_id = p_order_id;

  v_new := array(select t.id from unnest(v_ids) as t(id) where t.id <> all (v_current));
  v_removed := array(select c.id from unnest(v_current) as c(id) where c.id <> all (v_ids));
  v_staying := array(select c.id from unnest(v_current) as c(id) where c.id = any (v_ids));

  if not v_time_changed and cardinality(v_new) = 0 and cardinality(v_removed) = 0 then
    return;
  end if;

  if v_time_changed then
    begin
      update public.work_orders wo
      set scheduled_start = p_scheduled_start, scheduled_end = v_end
      where wo.id = p_order_id;
    exception
      when check_violation or not_null_violation then
        raise exception 'invalid_input';
    end;
  end if;

  if cardinality(v_removed) > 0 then
    -- A removed technician's open decline request is settled by the removal.
    update public.order_decline_requests r
    set status = 'approved', decided_by = v_actor, decided_at = now()
    where r.work_order_id = p_order_id
      and r.status = 'pending'
      and r.technician_id = any (v_removed);

    delete from public.order_technicians ot
    where ot.work_order_id = p_order_id
      and ot.technician_id = any (v_removed);
  end if;

  if cardinality(v_new) > 0 then
    insert into public.order_technicians (work_order_id, technician_id, company_id)
    select p_order_id, t.id, v_company_id
    from unnest(v_new) as t(id);
  end if;

  perform private.refresh_order_status(p_order_id);

  -- Removed technicians get nothing (DB.md section 12).
  if v_time_changed and cardinality(v_staying) > 0 then
    perform private.notify(
      v_staying,
      p_order_id,
      'order_edited',
      'Work order updated',
      private.order_notification_body(v_order.order_code, v_order.job_title, p_scheduled_start)
    );
  end if;

  if cardinality(v_new) > 0 then
    perform private.notify(
      v_new,
      p_order_id,
      'order_assigned',
      'New work order',
      private.order_notification_body(v_order.order_code, v_order.job_title, p_scheduled_start)
    );
  end if;
end;
$$;

revoke all on function private.schedule_work_order(uuid, timestamptz, integer, uuid[]) from public;
grant execute on function private.schedule_work_order(uuid, timestamptz, integer, uuid[]) to authenticated;

-- Thin security invoker wrapper in public (section 8.1).

create or replace function public.schedule_work_order(
  p_order_id uuid,
  p_scheduled_start timestamptz,
  p_estimated_minutes integer,
  p_technician_ids uuid[]
)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.schedule_work_order(p_order_id, p_scheduled_start, p_estimated_minutes, p_technician_ids);
$$;

revoke all on function public.schedule_work_order(uuid, timestamptz, integer, uuid[])
from public, anon, service_role;
grant execute on function public.schedule_work_order(uuid, timestamptz, integer, uuid[])
to authenticated;

-- ----------------------------------------------------------------------
-- 8.5 get_calendar_entries (MGR-14, A-62, A-69): one row per order and
-- technician, for company orders that are not cancelled. A row qualifies when
-- the planned slot, or that technician's actual work, overlaps [p_from, p_to).
-- Work that has not finished runs until now.
-- ----------------------------------------------------------------------

create or replace function public.get_calendar_entries(
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  id uuid,
  order_code text,
  job_title text,
  client_name text,
  client_address text,
  category public.order_category,
  priority public.order_priority,
  status public.order_status,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  estimated_minutes integer,
  technician_id uuid,
  confirmation public.confirmation_state,
  work_state public.work_state,
  started_at timestamptz,
  finished_at timestamptz,
  entered_by_manager boolean
)
language sql stable security invoker
set search_path = ''
as $$
  select
    wo.id, wo.order_code, wo.job_title, wo.client_name, wo.client_address,
    wo.category, wo.priority, wo.status,
    wo.scheduled_start, wo.scheduled_end, wo.estimated_minutes,
    ot.technician_id, ot.confirmation, ot.work_state, ot.started_at, ot.finished_at,
    (ot.started_by is not null and ot.started_by <> ot.technician_id)
      or (ot.finished_by is not null and ot.finished_by <> ot.technician_id)
  from public.work_orders wo
  join public.order_technicians ot on ot.work_order_id = wo.id
  where wo.company_id = (select private.managed_company_id())
    and wo.status <> 'cancelled'
    and (
      (wo.scheduled_start < p_to and wo.scheduled_end > p_from)
      or (
        ot.started_at is not null
        and ot.started_at < p_to
        and coalesce(ot.finished_at, now()) > p_from
      )
    )
  order by wo.scheduled_start, wo.order_code, ot.assigned_at;
$$;

-- ----------------------------------------------------------------------
-- 8.5 get_technician_workload (MGR-3): waiting, scheduled and in_progress
-- orders that start in the range. A technician with no such order has no row.
-- ----------------------------------------------------------------------

create or replace function public.get_technician_workload(
  p_from timestamptz,
  p_to timestamptz
)
returns table (technician_id uuid, scheduled_minutes integer, order_count integer)
language sql stable security invoker
set search_path = ''
as $$
  select
    ot.technician_id,
    coalesce(sum(wo.estimated_minutes), 0)::integer,
    count(*)::integer
  from public.order_technicians ot
  join public.work_orders wo on wo.id = ot.work_order_id
  where wo.company_id = (select private.managed_company_id())
    and wo.status in ('waiting', 'scheduled', 'in_progress')
    and wo.scheduled_start >= p_from
    and wo.scheduled_start < p_to
  group by ot.technician_id
  order by ot.technician_id;
$$;

revoke all on function
  public.get_calendar_entries(timestamptz, timestamptz),
  public.get_technician_workload(timestamptz, timestamptz)
from public, anon, service_role;
grant execute on function
  public.get_calendar_entries(timestamptz, timestamptz),
  public.get_technician_workload(timestamptz, timestamptz)
to authenticated;
