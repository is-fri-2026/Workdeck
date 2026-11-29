-- Workdeck: Manager technician profile. Work-order creation, schedule
-- conflicts, technician read functions, and manager -> technician account rules.
-- Source: docs/DB.md sections 8.1, 8.2, 8.5, 8.6;
-- apps/web/tasks/004-MANAGER-TECHNICIAN-PROFILE.TODO.md.

-- ----------------------------------------------------------------------
-- 8.2 create_work_order (definer in private, invoker wrapper in public)
-- ----------------------------------------------------------------------

create function private.create_work_order(
  p_job_title text,
  p_client_name text,
  p_client_address text,
  p_contact_number text,
  p_description text,
  p_priority public.order_priority,
  p_category public.order_category,
  p_scheduled_start timestamptz,
  p_estimated_minutes integer,
  p_technician_ids uuid[] default '{}',
  p_checklist text[] default '{}'
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_actor uuid;
  v_number integer;
  v_order_id uuid;
  v_code text;
  v_ids uuid[];
begin
  v_company_id := private.managed_company_id();
  v_actor := auth.uid();
  if v_company_id is null or v_actor is null then
    raise exception 'not_authorized';
  end if;

  if p_scheduled_start is null
    or p_estimated_minutes is null
    or p_estimated_minutes not between 15 and 480
    or p_priority is null
    or p_category is null then
    raise exception 'invalid_input';
  end if;

  select coalesce(array_agg(distinct t.id), '{}')
  into v_ids
  from unnest(coalesce(p_technician_ids, '{}')) as t(id)
  where t.id is not null;

  select c.next_order_number into v_number
  from public.companies c
  where c.id = v_company_id
  for update;

  update public.companies c
  set next_order_number = v_number + 1
  where c.id = v_company_id;

  begin
    insert into public.work_orders (
      company_id, order_number, job_title, client_name, client_address,
      contact_number, description, priority, category,
      scheduled_start, scheduled_end, created_by
    )
    values (
      v_company_id,
      v_number,
      btrim(p_job_title),
      btrim(p_client_name),
      btrim(p_client_address),
      btrim(p_contact_number),
      nullif(btrim(coalesce(p_description, '')), ''),
      p_priority,
      p_category,
      p_scheduled_start,
      p_scheduled_start + make_interval(mins => p_estimated_minutes),
      v_actor
    )
    returning id, order_code into v_order_id, v_code;
  exception
    when check_violation or not_null_violation or foreign_key_violation
      or unique_violation or string_data_right_truncation then
      raise exception 'invalid_input';
  end;

  if cardinality(v_ids) > 0 then
    if (
      select count(*)
      from public.profiles p
      where p.id = any (v_ids)
        and p.company_id = v_company_id
        and p.role = 'technician'
        and p.deactivated_at is null
    ) <> cardinality(v_ids) then
      raise exception 'invalid_technician';
    end if;

    insert into public.order_technicians (work_order_id, technician_id, company_id)
    select v_order_id, t.id, v_company_id
    from unnest(v_ids) as t(id);
  end if;

  insert into public.order_checklist_items (company_id, work_order_id, position, label)
  select v_company_id, v_order_id, (row_number() over (order by i.ord))::integer, i.label
  from (
    select u.ord, btrim(u.label) as label
    from unnest(coalesce(p_checklist, '{}')) with ordinality as u(label, ord)
    where btrim(coalesce(u.label, '')) <> ''
  ) i;

  perform private.refresh_order_status(v_order_id);

  if cardinality(v_ids) > 0 then
    perform private.notify(
      v_ids,
      v_order_id,
      'order_assigned',
      'New work order',
      v_code || ' · ' || btrim(p_job_title) || ' · '
        || to_char(p_scheduled_start at time zone private.app_timezone(), 'FMDD Mon, HH24:MI')
    );
  end if;

  return v_order_id;
end;
$$;

revoke all on function
  private.create_work_order(text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer, uuid[], text[])
from public;
grant execute on function
  private.create_work_order(text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer, uuid[], text[])
to authenticated;

create function public.create_work_order(
  p_job_title text,
  p_client_name text,
  p_client_address text,
  p_contact_number text,
  p_description text,
  p_priority public.order_priority,
  p_category public.order_category,
  p_scheduled_start timestamptz,
  p_estimated_minutes integer,
  p_technician_ids uuid[] default '{}',
  p_checklist text[] default '{}'
)
returns uuid
language sql security invoker
set search_path = ''
as $$
  select private.create_work_order(
    p_job_title, p_client_name, p_client_address, p_contact_number, p_description,
    p_priority, p_category, p_scheduled_start, p_estimated_minutes,
    p_technician_ids, p_checklist
  );
$$;

revoke all on function
  public.create_work_order(text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer, uuid[], text[])
from public, anon, service_role;
grant execute on function
  public.create_work_order(text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer, uuid[], text[])
to authenticated;

-- ----------------------------------------------------------------------
-- 8.5 get_schedule_conflicts
-- ----------------------------------------------------------------------

create function public.get_schedule_conflicts(
  p_technician_ids uuid[],
  p_start timestamptz,
  p_end timestamptz,
  p_exclude_order_id uuid default null
)
returns table (
  technician_id uuid,
  work_order_id uuid,
  order_code text,
  job_title text,
  scheduled_start timestamptz,
  scheduled_end timestamptz
)
language sql stable security invoker
set search_path = ''
as $$
  select ot.technician_id, wo.id, wo.order_code, wo.job_title, wo.scheduled_start, wo.scheduled_end
  from public.order_technicians ot
  join public.work_orders wo on wo.id = ot.work_order_id
  where wo.company_id = (select private.managed_company_id())
    and ot.technician_id = any (coalesce(p_technician_ids, '{}'))
    and ot.confirmation = 'accepted'
    and wo.status not in ('completed', 'cancelled')
    and wo.scheduled_start < p_end
    and wo.scheduled_end > p_start
    and (p_exclude_order_id is null or wo.id <> p_exclude_order_id)
  order by wo.scheduled_start, wo.id;
$$;

revoke all on function public.get_schedule_conflicts(uuid[], timestamptz, timestamptz, uuid)
from public, anon, service_role;
grant execute on function public.get_schedule_conflicts(uuid[], timestamptz, timestamptz, uuid)
to authenticated;

-- ----------------------------------------------------------------------
-- 8.5 Technician read functions
-- ----------------------------------------------------------------------

create function public.get_technician_stats(
  p_technician_id uuid,
  p_day_from timestamptz,
  p_day_to timestamptz,
  p_month_from timestamptz,
  p_month_to timestamptz
)
returns table (
  today_orders integer,
  today_in_progress integer,
  month_completed integer,
  month_work_seconds bigint,
  month_average_work_seconds integer
)
language sql stable security invoker
set search_path = ''
as $$
  select
    (select count(*)::integer
       from public.order_technicians ot
       join public.work_orders wo on wo.id = ot.work_order_id
      where ot.technician_id = p.id
        and wo.scheduled_start >= p_day_from and wo.scheduled_start < p_day_to
        and wo.status <> 'cancelled'),
    (select count(*)::integer
       from public.order_technicians ot
       join public.work_orders wo on wo.id = ot.work_order_id
      where ot.technician_id = p.id
        and wo.scheduled_start >= p_day_from and wo.scheduled_start < p_day_to
        and wo.status = 'in_progress'),
    m.completed,
    m.work_seconds,
    m.average
  from public.profiles p
  cross join lateral (
    select
      (count(*) filter (where wo.status = 'completed'))::integer as completed,
      coalesce(sum(ot.work_seconds), 0)::bigint as work_seconds,
      (round(avg(ot.work_seconds) filter (where wo.status = 'completed')))::integer as average
    from public.order_technicians ot
    join public.work_orders wo on wo.id = ot.work_order_id
    where ot.technician_id = p.id
      and ot.finished_at >= p_month_from and ot.finished_at < p_month_to
  ) m
  where p.id = p_technician_id
    and p.role = 'technician'
    and p.company_id = (select private.managed_company_id());
$$;

create function public.get_technician_daily_activity(
  p_technician_id uuid,
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  day date,
  completed_orders integer,
  work_seconds bigint
)
language sql stable security invoker
set search_path = ''
as $$
  select
    (ot.finished_at at time zone private.app_timezone())::date,
    (count(*) filter (where wo.status = 'completed'))::integer,
    coalesce(sum(ot.work_seconds), 0)::bigint
  from public.order_technicians ot
  join public.work_orders wo on wo.id = ot.work_order_id
  join public.profiles p on p.id = ot.technician_id
  where ot.technician_id = p_technician_id
    and p.role = 'technician'
    and p.company_id = (select private.managed_company_id())
    and ot.finished_at >= p_from and ot.finished_at < p_to
  group by 1
  order by 1;
$$;

create function public.get_technician_orders(
  p_technician_id uuid,
  p_search text default null,
  p_status public.order_status default null,
  p_priority public.order_priority default null,
  p_category public.order_category default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_sort text default 'appointment',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  order_code text,
  job_title text,
  client_name text,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  estimated_minutes integer,
  status public.order_status,
  priority public.order_priority,
  category public.order_category,
  confirmation public.confirmation_state,
  work_state public.work_state,
  assigned_at timestamptz,
  total_count integer
)
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_search text;
begin
  v_company_id := (select private.managed_company_id());
  if v_company_id is null then
    return;
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_technician_id and p.role = 'technician' and p.company_id = v_company_id
  ) then
    return;
  end if;

  v_search := nullif(lower(btrim(p_search)), '');

  return query
  select
    wo.id, wo.order_code, wo.job_title, wo.client_name,
    wo.scheduled_start, wo.scheduled_end, wo.estimated_minutes,
    wo.status, wo.priority, wo.category,
    ot.confirmation, ot.work_state, ot.assigned_at,
    (count(*) over ())::integer
  from public.order_technicians ot
  join public.work_orders wo on wo.id = ot.work_order_id
  where ot.technician_id = p_technician_id
    and wo.company_id = v_company_id
    and (
      v_search is null
      or strpos(lower(wo.order_code), v_search) > 0
      or strpos(lower(wo.job_title), v_search) > 0
      or strpos(lower(wo.client_name), v_search) > 0
    )
    and (p_status is null or wo.status = p_status)
    and (p_priority is null or wo.priority = p_priority)
    and (p_category is null or wo.category = p_category)
    and (p_from is null or wo.scheduled_start >= p_from)
    and (p_to is null or wo.scheduled_start < p_to)
  order by
    case when p_sort = 'assigned' then ot.assigned_at end desc nulls last,
    wo.scheduled_start desc,
    wo.id
  limit greatest(1, least(coalesce(p_limit, 20), 50))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

revoke all on function
  public.get_technician_stats(uuid, timestamptz, timestamptz, timestamptz, timestamptz),
  public.get_technician_daily_activity(uuid, timestamptz, timestamptz),
  public.get_technician_orders(uuid, text, public.order_status, public.order_priority,
    public.order_category, timestamptz, timestamptz, text, integer, integer)
from public, anon, service_role;
grant execute on function
  public.get_technician_stats(uuid, timestamptz, timestamptz, timestamptz, timestamptz),
  public.get_technician_daily_activity(uuid, timestamptz, timestamptz),
  public.get_technician_orders(uuid, text, public.order_status, public.order_priority,
    public.order_category, timestamptz, timestamptz, text, integer, integer)
to authenticated;

-- ----------------------------------------------------------------------
-- 8.6 Managers manage technicians of their own company
-- ----------------------------------------------------------------------

create or replace function public.account_assert_manageable(p_actor_id uuid, p_target_id uuid)
returns void
language plpgsql stable
set search_path = ''
as $$
declare
  v_actor public.profiles;
begin
  select * into v_actor from public.profiles a where a.id = p_actor_id;

  if not found or v_actor.deactivated_at is not null then
    raise exception 'not_authorized';
  end if;

  if v_actor.role = 'system_admin' then
    if not exists (
      select 1 from public.profiles t
      where t.id = p_target_id and t.role = 'manager' and t.deactivated_at is null
    ) then
      raise exception 'not_authorized';
    end if;
  elsif v_actor.role = 'manager' and not v_actor.must_change_password then
    if not exists (
      select 1 from public.profiles t
      where t.id = p_target_id
        and t.role = 'technician'
        and t.company_id = v_actor.company_id
        and t.deactivated_at is null
    ) then
      raise exception 'not_authorized';
    end if;
  else
    raise exception 'not_authorized';
  end if;
end;
$$;

-- Idempotent, so a failed ban can be retried. A technician with unfinished work
-- on an open order cannot be deactivated (AC-17, A-14).
create or replace function public.account_deactivate(p_actor_id uuid, p_target_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_actor public.profiles;
  v_target public.profiles;
  v_company_id uuid;
begin
  select * into v_actor from public.profiles a where a.id = p_actor_id;
  if not found or v_actor.deactivated_at is not null then
    raise exception 'not_authorized';
  end if;

  select * into v_target from public.profiles t where t.id = p_target_id;
  if not found then
    raise exception 'not_authorized';
  end if;

  if v_actor.role = 'system_admin' then
    if v_target.role <> 'manager' then
      raise exception 'not_authorized';
    end if;
  elsif v_actor.role = 'manager' and not v_actor.must_change_password then
    if v_target.role <> 'technician' or v_target.company_id is distinct from v_actor.company_id then
      raise exception 'not_authorized';
    end if;
  else
    raise exception 'not_authorized';
  end if;

  if v_target.role = 'technician' and v_target.deactivated_at is null and exists (
    select 1
    from public.order_technicians ot
    join public.work_orders wo on wo.id = ot.work_order_id
    where ot.technician_id = p_target_id
      and ot.work_state <> 'finished'
      and wo.status in ('waiting', 'scheduled', 'in_progress')
  ) then
    raise exception 'open_orders_exist';
  end if;

  update public.profiles p
  set deactivated_at = now()
  where p.id = p_target_id
    and p.deactivated_at is null
  returning p.company_id into v_company_id;

  if found then
    perform private.log_activity('user_deactivated', p_actor_id, v_company_id, p_target_id);
  end if;
end;
$$;
