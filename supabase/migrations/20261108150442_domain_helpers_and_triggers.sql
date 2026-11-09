-- Workdeck: Rule helpers, table triggers, and the Auth trigger.
-- Source: docs/DB.md section 5.

-- ----------------------------------------------------------------------
-- 5.1 Internal rule helpers
-- ----------------------------------------------------------------------

create function private.app_timezone()
returns text
language sql immutable
set search_path = ''
as $$
  select 'Europe/Ljubljana'::text;
$$;

create function private.field_edits_open(
  p_status public.order_status,
  p_corrections_until timestamptz
)
returns boolean
language sql stable
set search_path = ''
as $$
  select p_status = 'in_progress'
    or (p_status = 'completed' and now() <= p_corrections_until);
$$;

create function private.personal_work_seconds(
  p_technician_id uuid,
  p_started_at timestamptz,
  p_finished_at timestamptz
)
returns integer
language sql stable
set search_path = ''
as $$
  select greatest(
    0,
    extract(epoch from (p_finished_at - p_started_at))::integer
      - coalesce(
          sum(
            extract(epoch from (
              least(coalesce(b.ended_at, p_finished_at), p_finished_at)
              - greatest(b.started_at, p_started_at)
            ))
          )::integer,
          0
        )
  )
  from public.technician_breaks b
  where b.technician_id = p_technician_id
    and b.started_at < p_finished_at
    and coalesce(b.ended_at, p_finished_at) > p_started_at;
$$;

create function private.refresh_order_status(p_order_id uuid)
returns public.order_status
language plpgsql
set search_path = ''
as $$
declare
  v_status public.order_status;
  v_total integer;
  v_accepted integer;
  v_finished integer;
  v_first_start timestamptz;
  v_last_finish timestamptz;
  v_all_finished boolean;
  v_complete boolean;
begin
  select wo.status into v_status
  from public.work_orders wo
  where wo.id = p_order_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;

  if v_status in ('completed', 'cancelled') then
    return v_status;
  end if;

  select
    count(*),
    count(*) filter (where ot.confirmation = 'accepted'),
    count(*) filter (where ot.work_state = 'finished'),
    min(ot.started_at),
    max(ot.finished_at)
  into v_total, v_accepted, v_finished, v_first_start, v_last_finish
  from public.order_technicians ot
  where ot.work_order_id = p_order_id;

  if v_first_start is null then
    v_status := case
      when v_total = 0 then 'new'::public.order_status
      when v_accepted = v_total then 'scheduled'::public.order_status
      else 'waiting'::public.order_status
    end;

    update public.work_orders wo
    set status = v_status
    where wo.id = p_order_id and wo.status is distinct from v_status;

    return v_status;
  end if;

  v_all_finished := v_finished = v_total;
  v_complete := v_all_finished and exists (
    select 1 from public.order_signatures s where s.work_order_id = p_order_id
  );
  v_status := case
    when v_complete then 'completed'::public.order_status
    else 'in_progress'::public.order_status
  end;

  update public.work_orders wo
  set
    status = v_status,
    started_at = v_first_start,
    finished_at = case when v_all_finished then v_last_finish end,
    completed_at = case when v_complete then now() end,
    corrections_until = case when v_complete then now() + interval '1 hour' end
  where wo.id = p_order_id;

  return v_status;
end;
$$;

create function private.notify(
  p_recipient_ids uuid[],
  p_order_id uuid,
  p_type public.notification_type,
  p_title text,
  p_body text
)
returns void
language sql
set search_path = ''
as $$
  insert into public.notifications (company_id, recipient_id, work_order_id, type, title, body)
  select wo.company_id, recipient.id, wo.id, p_type, p_title, p_body
  from public.work_orders wo
  cross join unnest(p_recipient_ids) as recipient (id)
  where wo.id = p_order_id;
$$;

revoke all on function
  private.app_timezone(),
  private.field_edits_open(public.order_status, timestamptz),
  private.personal_work_seconds(uuid, timestamptz, timestamptz),
  private.refresh_order_status(uuid),
  private.notify(uuid[], uuid, public.notification_type, text, text)
from public;

grant execute on function private.app_timezone() to authenticated, service_role;

-- ----------------------------------------------------------------------
-- 5.2 Table triggers
-- ----------------------------------------------------------------------

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger work_orders_set_updated_at
before update on public.work_orders
for each row execute function private.set_updated_at();

create function private.reset_order_geocode()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.latitude := null;
  new.longitude := null;
  new.geocode_status := 'pending';
  new.geocoded_at := null;
  return new;
end;
$$;

create trigger work_orders_reset_geocode
before update of client_address on public.work_orders
for each row
when (old.client_address is distinct from new.client_address)
execute function private.reset_order_geocode();

-- ----------------------------------------------------------------------
-- 5.3 Auth triggers
-- ----------------------------------------------------------------------

create function private.sync_profile_from_auth()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles p
  set
    email = coalesce(new.email, p.email),
    must_change_password = case
      when new.encrypted_password is distinct from old.encrypted_password then false
      else p.must_change_password
    end
  where p.id = new.id;

  return null;
end;
$$;

revoke all on function
  private.set_updated_at(),
  private.reset_order_geocode(),
  private.sync_profile_from_auth()
from public;

create trigger on_auth_user_synced
after update on auth.users
for each row
when (
  old.email is distinct from new.email
  or old.encrypted_password is distinct from new.encrypted_password
)
execute function private.sync_profile_from_auth();
