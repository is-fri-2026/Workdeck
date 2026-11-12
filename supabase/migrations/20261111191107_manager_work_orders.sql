-- Workdeck: Manager work orders page. Company order list and status counts,
-- editing details, technicians and checklist, and cancelling.
-- Source: docs/DB.md sections 8.1, 8.2, 8.5;
-- apps/web/tasks/005-MANAGER-WORK-ORDERS.TODO.md.

-- ----------------------------------------------------------------------
-- Shared: the notification body "WO-00042 · <job title> · 12 Nov, 09:00"
-- ----------------------------------------------------------------------

create or replace function private.order_notification_body(
  p_order_code text,
  p_job_title text,
  p_scheduled_start timestamptz
)
returns text
language sql stable
set search_path = ''
as $$
  select p_order_code || ' · ' || p_job_title || ' · '
    || to_char(p_scheduled_start at time zone private.app_timezone(), 'FMDD Mon, HH24:MI');
$$;

revoke all on function private.order_notification_body(text, text, timestamptz) from public;

-- ----------------------------------------------------------------------
-- 8.2 update_work_order: details only. The status does not change (A-7).
-- With no changed field it writes nothing and sends no notification.
-- ----------------------------------------------------------------------

create or replace function private.update_work_order(
  p_order_id uuid,
  p_job_title text,
  p_client_name text,
  p_client_address text,
  p_contact_number text,
  p_description text,
  p_priority public.order_priority,
  p_category public.order_category,
  p_scheduled_start timestamptz,
  p_estimated_minutes integer
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_order public.work_orders;
  v_description text;
  v_end timestamptz;
  v_recipients uuid[];
begin
  v_company_id := private.managed_company_id();
  if v_company_id is null then
    raise exception 'not_authorized';
  end if;

  select * into v_order
  from public.work_orders wo
  where wo.id = p_order_id and wo.company_id = v_company_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;

  if v_order.status in ('completed', 'cancelled') then
    raise exception 'invalid_order_state';
  end if;

  if p_scheduled_start is null
    or p_estimated_minutes is null
    or p_estimated_minutes not between 15 and 480
    or p_priority is null
    or p_category is null then
    raise exception 'invalid_input';
  end if;

  v_description := nullif(btrim(coalesce(p_description, '')), '');
  v_end := p_scheduled_start + make_interval(mins => p_estimated_minutes);

  if v_order.job_title is not distinct from btrim(p_job_title)
    and v_order.client_name is not distinct from btrim(p_client_name)
    and v_order.client_address is not distinct from btrim(p_client_address)
    and v_order.contact_number is not distinct from btrim(p_contact_number)
    and v_order.description is not distinct from v_description
    and v_order.priority = p_priority
    and v_order.category = p_category
    and v_order.scheduled_start = p_scheduled_start
    and v_order.scheduled_end = v_end then
    return;
  end if;

  begin
    update public.work_orders wo
    set
      job_title = btrim(p_job_title),
      client_name = btrim(p_client_name),
      client_address = btrim(p_client_address),
      contact_number = btrim(p_contact_number),
      description = v_description,
      priority = p_priority,
      category = p_category,
      scheduled_start = p_scheduled_start,
      scheduled_end = v_end
    where wo.id = p_order_id;
  exception
    when check_violation or not_null_violation or string_data_right_truncation then
      raise exception 'invalid_input';
  end;

  select coalesce(array_agg(ot.technician_id), '{}')
  into v_recipients
  from public.order_technicians ot
  where ot.work_order_id = p_order_id;

  if cardinality(v_recipients) > 0 then
    perform private.notify(
      v_recipients,
      p_order_id,
      'order_edited',
      'Work order updated',
      private.order_notification_body(v_order.order_code, btrim(p_job_title), p_scheduled_start)
    );
  end if;
end;
$$;

-- ----------------------------------------------------------------------
-- 8.2 set_order_technicians: only before work starts (A-7).
-- ----------------------------------------------------------------------

create or replace function private.set_order_technicians(p_order_id uuid, p_technician_ids uuid[])
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_actor uuid;
  v_order public.work_orders;
  v_ids uuid[];
  v_new uuid[];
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

  -- A removed technician's open decline request is settled by the removal.
  update public.order_decline_requests r
  set status = 'approved', decided_by = v_actor, decided_at = now()
  where r.work_order_id = p_order_id
    and r.status = 'pending'
    and not exists (select 1 from unnest(v_ids) as t(id) where t.id = r.technician_id);

  delete from public.order_technicians ot
  where ot.work_order_id = p_order_id
    and not exists (select 1 from unnest(v_ids) as t(id) where t.id = ot.technician_id);

  select coalesce(array_agg(t.id), '{}')
  into v_new
  from unnest(v_ids) as t(id)
  where not exists (
    select 1 from public.order_technicians ot
    where ot.work_order_id = p_order_id and ot.technician_id = t.id
  );

  insert into public.order_technicians (work_order_id, technician_id, company_id)
  select p_order_id, t.id, v_company_id
  from unnest(v_new) as t(id);

  perform private.refresh_order_status(p_order_id);

  if cardinality(v_new) > 0 then
    perform private.notify(
      v_new,
      p_order_id,
      'order_assigned',
      'New work order',
      private.order_notification_body(v_order.order_code, v_order.job_title, v_order.scheduled_start)
    );
  end if;
end;
$$;

-- ----------------------------------------------------------------------
-- 8.2 set_checklist_items: [{ "id": uuid or null, "label": text }].
-- Array order sets the position, retained IDs keep their ticks, and blank
-- labels are dropped.
-- ----------------------------------------------------------------------

create or replace function private.set_checklist_items(p_order_id uuid, p_items jsonb)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_order public.work_orders;
  v_ids uuid[];
  v_labels text[];
  v_recipients uuid[];
begin
  v_company_id := private.managed_company_id();
  if v_company_id is null then
    raise exception 'not_authorized';
  end if;

  select * into v_order
  from public.work_orders wo
  where wo.id = p_order_id and wo.company_id = v_company_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;

  if v_order.status in ('completed', 'cancelled') then
    raise exception 'invalid_order_state';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'invalid_input';
  end if;

  begin
    select
      coalesce(array_agg(item.id order by item.ord), '{}'),
      coalesce(array_agg(item.label order by item.ord), '{}')
    into v_ids, v_labels
    from (
      select
        e.ord,
        nullif(e.value ->> 'id', '')::uuid as id,
        btrim(coalesce(e.value ->> 'label', '')) as label
      from jsonb_array_elements(p_items) with ordinality as e(value, ord)
    ) item
    where item.label <> '';
  exception
    when invalid_text_representation then
      raise exception 'invalid_input';
  end;

  -- Every ID must be an item of this order, and appear once.
  if exists (
    select 1
    from unnest(v_ids) as t(id)
    where t.id is not null
      and not exists (
        select 1 from public.order_checklist_items c
        where c.id = t.id and c.work_order_id = p_order_id
      )
  ) or (
    select count(t.id) <> count(distinct t.id) from unnest(v_ids) as t(id)
  ) then
    raise exception 'invalid_input';
  end if;

  -- The same items, labels and order: nothing to write and nobody to notify.
  if v_ids = coalesce((
      select array_agg(c.id order by c.position, c.created_at)
      from public.order_checklist_items c
      where c.work_order_id = p_order_id
    ), '{}')
    and v_labels = coalesce((
      select array_agg(c.label order by c.position, c.created_at)
      from public.order_checklist_items c
      where c.work_order_id = p_order_id
    ), '{}') then
    return;
  end if;

  delete from public.order_checklist_items c
  where c.work_order_id = p_order_id
    and not exists (select 1 from unnest(v_ids) as t(id) where t.id = c.id);

  for i in 1 .. cardinality(v_labels) loop
    if v_ids[i] is null then
      insert into public.order_checklist_items (company_id, work_order_id, position, label)
      values (v_company_id, p_order_id, i, v_labels[i]);
    else
      update public.order_checklist_items c
      set position = i, label = v_labels[i]
      where c.id = v_ids[i];
    end if;
  end loop;

  select coalesce(array_agg(ot.technician_id), '{}')
  into v_recipients
  from public.order_technicians ot
  where ot.work_order_id = p_order_id;

  if cardinality(v_recipients) > 0 then
    perform private.notify(
      v_recipients,
      p_order_id,
      'order_edited',
      'Work order updated',
      private.order_notification_body(v_order.order_code, v_order.job_title, v_order.scheduled_start)
    );
  end if;
end;
$$;

-- ----------------------------------------------------------------------
-- 8.2 cancel_work_order: only before work starts (AC-10).
-- ----------------------------------------------------------------------

create or replace function private.cancel_work_order(p_order_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_actor uuid;
  v_order public.work_orders;
  v_recipients uuid[];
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

  update public.work_orders wo
  set status = 'cancelled', cancelled_at = now(), cancelled_by = v_actor
  where wo.id = p_order_id;

  select coalesce(array_agg(ot.technician_id), '{}')
  into v_recipients
  from public.order_technicians ot
  where ot.work_order_id = p_order_id;

  if cardinality(v_recipients) > 0 then
    perform private.notify(
      v_recipients,
      p_order_id,
      'order_cancelled',
      'Work order cancelled',
      private.order_notification_body(v_order.order_code, v_order.job_title, v_order.scheduled_start)
    );
  end if;
end;
$$;

revoke all on function
  private.update_work_order(uuid, text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer),
  private.set_order_technicians(uuid, uuid[]),
  private.set_checklist_items(uuid, jsonb),
  private.cancel_work_order(uuid)
from public;
grant execute on function
  private.update_work_order(uuid, text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer),
  private.set_order_technicians(uuid, uuid[]),
  private.set_checklist_items(uuid, jsonb),
  private.cancel_work_order(uuid)
to authenticated;

-- Thin security invoker wrappers in public (section 8.1).

create or replace function public.update_work_order(
  p_order_id uuid,
  p_job_title text,
  p_client_name text,
  p_client_address text,
  p_contact_number text,
  p_description text,
  p_priority public.order_priority,
  p_category public.order_category,
  p_scheduled_start timestamptz,
  p_estimated_minutes integer
)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.update_work_order(
    p_order_id, p_job_title, p_client_name, p_client_address, p_contact_number,
    p_description, p_priority, p_category, p_scheduled_start, p_estimated_minutes
  );
$$;

create or replace function public.set_order_technicians(p_order_id uuid, p_technician_ids uuid[])
returns void
language sql security invoker
set search_path = ''
as $$
  select private.set_order_technicians(p_order_id, p_technician_ids);
$$;

create or replace function public.set_checklist_items(p_order_id uuid, p_items jsonb)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.set_checklist_items(p_order_id, p_items);
$$;

create or replace function public.cancel_work_order(p_order_id uuid)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.cancel_work_order(p_order_id);
$$;

revoke all on function
  public.update_work_order(uuid, text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer),
  public.set_order_technicians(uuid, uuid[]),
  public.set_checklist_items(uuid, jsonb),
  public.cancel_work_order(uuid)
from public, anon, service_role;
grant execute on function
  public.update_work_order(uuid, text, text, text, text, text, public.order_priority,
    public.order_category, timestamptz, integer),
  public.set_order_technicians(uuid, uuid[]),
  public.set_checklist_items(uuid, jsonb),
  public.cancel_work_order(uuid)
to authenticated;

-- ----------------------------------------------------------------------
-- 8.5 Company order list and status counts (MGR-5)
-- ----------------------------------------------------------------------

create or replace function public.get_work_orders(
  p_search text default null,
  p_status public.order_status default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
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
begin
  v_company_id := (select private.managed_company_id());
  if v_company_id is null then
    return;
  end if;

  v_search := nullif(lower(btrim(p_search)), '');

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
    and (p_status is null or wo.status = p_status)
    and (p_from is null or wo.scheduled_start >= p_from)
    and (p_to is null or wo.scheduled_start < p_to)
  order by wo.scheduled_start desc, wo.id
  limit greatest(1, least(coalesce(p_limit, 10), 50))
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

create or replace function public.get_work_order_counts(
  p_search text default null,
  p_from timestamptz default null,
  p_to timestamptz default null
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
    and (p_from is null or wo.scheduled_start >= p_from)
    and (p_to is null or wo.scheduled_start < p_to)
  group by wo.status
  order by wo.status;
$$;

revoke all on function
  public.get_work_orders(text, public.order_status, timestamptz, timestamptz, integer, integer),
  public.get_work_order_counts(text, timestamptz, timestamptz)
from public, anon, service_role;
grant execute on function
  public.get_work_orders(text, public.order_status, timestamptz, timestamptz, integer, integer),
  public.get_work_order_counts(text, timestamptz, timestamptz)
to authenticated;
