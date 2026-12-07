-- Technician field work: the 12 technician writes from docs/DB.md section 8.3.
--
-- Pattern (DB.md 8.1, same as get_order_team and create_work_order):
--   private.<name>  security definer, holds the rules
--   public.<name>   one-line security invoker wrapper, reachable through PostgREST
--
-- Every function takes identity from private.active_technician_id() (or, for the
-- manager path of record_no_signature, private.managed_company_id()), locks the
-- order, checks the rules, writes, and calls private.refresh_order_status.
--
-- Error codes (raised as the exception message):
--   not_authorized, order_not_found (also: caller not assigned), invalid_order_state,
--   invalid_input, clock_already_running, break_already_open, photo_limit_reached,
--   correction_window_closed, no_signature_reason_required

-- ---------------------------------------------------------------------------
-- accept_order: own confirmation pending; order waiting or in_progress
-- ---------------------------------------------------------------------------
create function private.accept_order(p_order_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_status public.order_status;
  v_confirmation public.confirmation_state;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select wo.status into v_status
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = p_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  select ot.confirmation into v_confirmation
  from public.order_technicians ot
  where ot.work_order_id = p_order_id and ot.technician_id = v_me
  for update;

  if v_confirmation <> 'pending' or v_status not in ('waiting', 'in_progress') then
    raise exception 'invalid_order_state';
  end if;

  update public.order_technicians ot
  set confirmation = 'accepted', confirmed_at = now()
  where ot.work_order_id = p_order_id and ot.technician_id = v_me;

  perform private.refresh_order_status(p_order_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- request_decline: own confirmation pending or accepted; order waiting or scheduled (A-6)
-- ---------------------------------------------------------------------------
create function private.request_decline(p_order_id uuid, p_reason text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_company_id uuid;
  v_status public.order_status;
  v_code text;
  v_confirmation public.confirmation_state;
  v_name text;
  v_managers uuid[];
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select wo.company_id, wo.status, wo.order_code
  into v_company_id, v_status, v_code
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = p_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  if v_reason is null then
    raise exception 'invalid_input';
  end if;

  select ot.confirmation into v_confirmation
  from public.order_technicians ot
  where ot.work_order_id = p_order_id and ot.technician_id = v_me
  for update;

  if v_confirmation not in ('pending', 'accepted') or v_status not in ('waiting', 'scheduled') then
    raise exception 'invalid_order_state';
  end if;

  update public.order_technicians ot
  set confirmation = 'decline_requested'
  where ot.work_order_id = p_order_id and ot.technician_id = v_me;

  insert into public.order_decline_requests (company_id, work_order_id, technician_id, reason)
  values (v_company_id, p_order_id, v_me, v_reason);

  perform private.refresh_order_status(p_order_id);

  select coalesce(array_agg(p.id), '{}')
  into v_managers
  from public.profiles p
  where p.company_id = v_company_id
    and p.role = 'manager'
    and p.deactivated_at is null;

  if cardinality(v_managers) > 0 then
    select p.full_name into v_name from public.profiles p where p.id = v_me;

    perform private.notify(
      v_managers, p_order_id, 'decline_requested', 'Decline requested',
      v_code || ' · ' || v_name || ' · ' || v_reason
    );
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- start_work: accepted, not started; order scheduled or in_progress (A-4);
-- no running clock (A-5) and no open break
-- ---------------------------------------------------------------------------
create function private.start_work(p_order_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_status public.order_status;
  v_confirmation public.confirmation_state;
  v_work_state public.work_state;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select wo.status into v_status
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = p_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  select ot.confirmation, ot.work_state into v_confirmation, v_work_state
  from public.order_technicians ot
  where ot.work_order_id = p_order_id and ot.technician_id = v_me
  for update;

  if v_confirmation <> 'accepted'
    or v_work_state <> 'not_started'
    or v_status not in ('scheduled', 'in_progress') then
    raise exception 'invalid_order_state';
  end if;

  if exists (
    select 1 from public.order_technicians ot
    where ot.technician_id = v_me and ot.work_state in ('working', 'on_break')
  ) then
    raise exception 'clock_already_running';
  end if;

  if exists (
    select 1 from public.technician_breaks b
    where b.technician_id = v_me and b.ended_at is null
  ) then
    raise exception 'break_already_open';
  end if;

  begin
    update public.order_technicians ot
    set work_state = 'working', started_at = now(), started_by = v_me
    where ot.work_order_id = p_order_id and ot.technician_id = v_me;
  exception
    when unique_violation then
      -- order_technicians_one_running_clock caught a concurrent start.
      raise exception 'clock_already_running';
  end;

  perform private.refresh_order_status(p_order_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- finish_work: own state working or on_break; order in_progress.
-- Returns the order status so the app can prompt for a signature (A-12).
-- ---------------------------------------------------------------------------
create function private.finish_work(p_order_id uuid)
returns public.order_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_status public.order_status;
  v_work_state public.work_state;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select wo.status into v_status
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = p_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  select ot.work_state into v_work_state
  from public.order_technicians ot
  where ot.work_order_id = p_order_id and ot.technician_id = v_me
  for update;

  if v_work_state not in ('working', 'on_break') or v_status <> 'in_progress' then
    raise exception 'invalid_order_state';
  end if;

  update public.technician_breaks b
  set ended_at = now()
  where b.technician_id = v_me and b.ended_at is null;

  update public.order_technicians ot
  set
    work_state = 'finished',
    finished_at = now(),
    finished_by = v_me,
    work_seconds = private.personal_work_seconds(v_me, ot.started_at, now())
  where ot.work_order_id = p_order_id and ot.technician_id = v_me;

  return private.refresh_order_status(p_order_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- start_break: no open break. Links the order whose clock is running, if any (TEC-8).
-- ---------------------------------------------------------------------------
create function private.start_break()
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_company_id uuid;
  v_order_id uuid;
  v_break_id uuid;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  if exists (
    select 1 from public.technician_breaks b
    where b.technician_id = v_me and b.ended_at is null
  ) then
    raise exception 'break_already_open';
  end if;

  select p.company_id into v_company_id from public.profiles p where p.id = v_me;

  select ot.work_order_id into v_order_id
  from public.order_technicians ot
  where ot.technician_id = v_me and ot.work_state = 'working';

  if v_order_id is not null then
    -- Lock the order before the technician row, the same order as the other functions.
    perform 1 from public.work_orders wo where wo.id = v_order_id for update;

    update public.order_technicians ot
    set work_state = 'on_break'
    where ot.work_order_id = v_order_id
      and ot.technician_id = v_me
      and ot.work_state = 'working';

    if not found then
      -- The clock stopped in the meantime (for example, a manager finished on my behalf).
      v_order_id := null;
    end if;
  end if;

  begin
    insert into public.technician_breaks (company_id, technician_id, work_order_id)
    values (v_company_id, v_me, v_order_id)
    returning id into v_break_id;
  exception
    when unique_violation then
      -- technician_breaks_one_open_break caught a concurrent start.
      raise exception 'break_already_open';
  end;

  return v_break_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- end_break: an open break exists. A linked order's state returns to working.
-- ---------------------------------------------------------------------------
create function private.end_break()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_break_id uuid;
  v_order_id uuid;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select b.id, b.work_order_id into v_break_id, v_order_id
  from public.technician_breaks b
  where b.technician_id = v_me and b.ended_at is null;

  if v_break_id is null then
    raise exception 'invalid_order_state';
  end if;

  if v_order_id is not null then
    perform 1 from public.work_orders wo where wo.id = v_order_id for update;
  end if;

  update public.technician_breaks b
  set ended_at = now()
  where b.id = v_break_id and b.ended_at is null;

  if not found then
    raise exception 'invalid_order_state';
  end if;

  if v_order_id is not null then
    update public.order_technicians ot
    set work_state = 'working'
    where ot.work_order_id = v_order_id
      and ot.technician_id = v_me
      and ot.work_state = 'on_break';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- set_checklist_item: order in_progress. Locked once completed (TEC-9).
-- ---------------------------------------------------------------------------
create function private.set_checklist_item(p_item_id uuid, p_done boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_order_id uuid;
  v_status public.order_status;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  if p_done is null then
    raise exception 'invalid_input';
  end if;

  select i.work_order_id into v_order_id
  from public.order_checklist_items i
  where i.id = p_item_id;

  if v_order_id is null then
    raise exception 'order_not_found';
  end if;

  select wo.status into v_status
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = v_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  if v_status <> 'in_progress' then
    raise exception 'invalid_order_state';
  end if;

  update public.order_checklist_items i
  set
    done_at = case when p_done then coalesce(i.done_at, now()) end,
    done_by = case when p_done then coalesce(i.done_by, v_me) end
  where i.id = p_item_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- set_my_comment: field edits open (in_progress, or completed within 1 hour)
-- ---------------------------------------------------------------------------
create function private.set_my_comment(p_order_id uuid, p_comment text)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_status public.order_status;
  v_until timestamptz;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select wo.status, wo.corrections_until into v_status, v_until
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = p_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  if not private.field_edits_open(v_status, v_until) then
    if v_status = 'completed' then
      raise exception 'correction_window_closed';
    end if;
    raise exception 'invalid_order_state';
  end if;

  update public.order_technicians ot
  set comment = nullif(btrim(coalesce(p_comment, '')), ''), comment_updated_at = now()
  where ot.work_order_id = p_order_id and ot.technician_id = v_me;
end;
$$;

-- ---------------------------------------------------------------------------
-- add_order_photo: field edits open. Path must belong to this order and exist in
-- the order-photos bucket. Takes the lowest free slot, or photo_limit_reached (AC-11).
-- ---------------------------------------------------------------------------
create function private.add_order_photo(p_order_id uuid, p_storage_path text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_path text := btrim(coalesce(p_storage_path, ''));
  v_company_id uuid;
  v_status public.order_status;
  v_until timestamptz;
  v_slot integer;
  v_photo_id uuid;
  v_constraint text;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select wo.company_id, wo.status, wo.corrections_until
  into v_company_id, v_status, v_until
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = p_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  if not private.field_edits_open(v_status, v_until) then
    if v_status = 'completed' then
      raise exception 'correction_window_closed';
    end if;
    raise exception 'invalid_order_state';
  end if;

  if split_part(v_path, '/', 1) <> v_company_id::text
    or private.storage_order_id(v_path) is distinct from p_order_id
    or not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'order-photos' and o.name = v_path
    ) then
    raise exception 'invalid_input';
  end if;

  -- The order row is locked, so concurrent adds on this order run one at a time.
  select min(s.slot) into v_slot
  from generate_series(1, 3) as s (slot)
  where not exists (
    select 1 from public.order_photos ph
    where ph.work_order_id = p_order_id and ph.slot = s.slot
  );

  if v_slot is null then
    raise exception 'photo_limit_reached';
  end if;

  begin
    insert into public.order_photos (company_id, work_order_id, slot, storage_path, uploaded_by)
    values (v_company_id, p_order_id, v_slot::smallint, v_path, v_me)
    returning id into v_photo_id;
  exception
    when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'order_photos_work_order_id_slot_key' then
        raise exception 'photo_limit_reached';
      end if;
      -- The same file is already recorded.
      raise exception 'invalid_input';
  end;

  return v_photo_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- remove_order_photo: field edits open. Returns the path for Storage removal.
-- Any technician on the order can remove any of its photos.
-- ---------------------------------------------------------------------------
create function private.remove_order_photo(p_photo_id uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_order_id uuid;
  v_path text;
  v_status public.order_status;
  v_until timestamptz;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select ph.work_order_id into v_order_id
  from public.order_photos ph
  where ph.id = p_photo_id;

  if v_order_id is null then
    raise exception 'order_not_found';
  end if;

  select wo.status, wo.corrections_until into v_status, v_until
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = v_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  if not private.field_edits_open(v_status, v_until) then
    if v_status = 'completed' then
      raise exception 'correction_window_closed';
    end if;
    raise exception 'invalid_order_state';
  end if;

  delete from public.order_photos ph
  where ph.id = p_photo_id
  returning ph.storage_path into v_path;

  if v_path is null then
    -- Removed by a colleague in the meantime.
    raise exception 'order_not_found';
  end if;

  return v_path;
end;
$$;

-- ---------------------------------------------------------------------------
-- record_signature: field edits open. Inserts or replaces the order's signature
-- and returns the previous file path (or null) for Storage removal.
-- ---------------------------------------------------------------------------
create function private.record_signature(
  p_order_id uuid,
  p_storage_path text,
  p_signer_name text
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_me uuid := private.active_technician_id();
  v_path text := btrim(coalesce(p_storage_path, ''));
  v_signer text := nullif(btrim(coalesce(p_signer_name, '')), '');
  v_company_id uuid;
  v_status public.order_status;
  v_until timestamptz;
  v_old_path text;
begin
  if v_me is null then
    raise exception 'not_authorized';
  end if;

  select wo.company_id, wo.status, wo.corrections_until
  into v_company_id, v_status, v_until
  from public.work_orders wo
  join public.order_technicians ot
    on ot.work_order_id = wo.id and ot.technician_id = v_me
  where wo.id = p_order_id
  for update of wo;

  if not found then
    raise exception 'order_not_found';
  end if;

  if not private.field_edits_open(v_status, v_until) then
    if v_status = 'completed' then
      raise exception 'correction_window_closed';
    end if;
    raise exception 'invalid_order_state';
  end if;

  if v_signer is null
    or split_part(v_path, '/', 1) <> v_company_id::text
    or private.storage_order_id(v_path) is distinct from p_order_id
    or not exists (
      select 1 from storage.objects o
      where o.bucket_id = 'order-signatures' and o.name = v_path
    ) then
    raise exception 'invalid_input';
  end if;

  select s.storage_path into v_old_path
  from public.order_signatures s
  where s.work_order_id = p_order_id
  for update;

  begin
    insert into public.order_signatures (
      work_order_id, company_id, storage_path, signer_name, no_signature_reason,
      recorded_by, recorded_at
    )
    values (p_order_id, v_company_id, v_path, v_signer, null, v_me, now())
    on conflict (work_order_id) do update
    set
      storage_path = excluded.storage_path,
      signer_name = excluded.signer_name,
      no_signature_reason = null,
      recorded_by = excluded.recorded_by,
      recorded_at = excluded.recorded_at;
  exception
    when unique_violation then
      -- The same file is already recorded on another order.
      raise exception 'invalid_input';
  end;

  perform private.refresh_order_status(p_order_id);

  -- Never hand back the file that is now current.
  return case when v_old_path is distinct from v_path then v_old_path end;
end;
$$;

-- ---------------------------------------------------------------------------
-- record_no_signature: a technician with field edits open, or a manager of the
-- company on an in_progress order where everyone has finished (DB.md 8.3).
-- Returns the previous signature file path (or null) for Storage removal.
-- ---------------------------------------------------------------------------
create function private.record_no_signature(p_order_id uuid, p_reason text)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_technician uuid := private.active_technician_id();
  v_managed_company uuid := private.managed_company_id();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_actor uuid;
  v_company_id uuid;
  v_status public.order_status;
  v_until timestamptz;
  v_finished_at timestamptz;
  v_old_path text;
begin
  if v_technician is not null then
    v_actor := v_technician;

    select wo.company_id, wo.status, wo.corrections_until
    into v_company_id, v_status, v_until
    from public.work_orders wo
    join public.order_technicians ot
      on ot.work_order_id = wo.id and ot.technician_id = v_technician
    where wo.id = p_order_id
    for update of wo;

    if not found then
      raise exception 'order_not_found';
    end if;

    if not private.field_edits_open(v_status, v_until) then
      if v_status = 'completed' then
        raise exception 'correction_window_closed';
      end if;
      raise exception 'invalid_order_state';
    end if;
  elsif v_managed_company is not null then
    v_actor := (select auth.uid());

    select wo.company_id, wo.status, wo.finished_at
    into v_company_id, v_status, v_finished_at
    from public.work_orders wo
    where wo.id = p_order_id and wo.company_id = v_managed_company
    for update;

    if not found then
      raise exception 'order_not_found';
    end if;

    if v_status <> 'in_progress' or v_finished_at is null then
      raise exception 'invalid_order_state';
    end if;
  else
    raise exception 'not_authorized';
  end if;

  if v_reason is null then
    raise exception 'no_signature_reason_required';
  end if;

  select s.storage_path into v_old_path
  from public.order_signatures s
  where s.work_order_id = p_order_id
  for update;

  insert into public.order_signatures (
    work_order_id, company_id, storage_path, signer_name, no_signature_reason,
    recorded_by, recorded_at
  )
  values (p_order_id, v_company_id, null, null, v_reason, v_actor, now())
  on conflict (work_order_id) do update
  set
    storage_path = null,
    signer_name = null,
    no_signature_reason = excluded.no_signature_reason,
    recorded_by = excluded.recorded_by,
    recorded_at = excluded.recorded_at;

  perform private.refresh_order_status(p_order_id);

  return v_old_path;
end;
$$;

-- ---------------------------------------------------------------------------
-- Private grants: callable only through the public wrappers by signed-in users.
-- ---------------------------------------------------------------------------
revoke all on function
  private.accept_order(uuid),
  private.request_decline(uuid, text),
  private.start_work(uuid),
  private.finish_work(uuid),
  private.start_break(),
  private.end_break(),
  private.set_checklist_item(uuid, boolean),
  private.set_my_comment(uuid, text),
  private.add_order_photo(uuid, text),
  private.remove_order_photo(uuid),
  private.record_signature(uuid, text, text),
  private.record_no_signature(uuid, text)
from public, anon, service_role;

grant execute on function
  private.accept_order(uuid),
  private.request_decline(uuid, text),
  private.start_work(uuid),
  private.finish_work(uuid),
  private.start_break(),
  private.end_break(),
  private.set_checklist_item(uuid, boolean),
  private.set_my_comment(uuid, text),
  private.add_order_photo(uuid, text),
  private.remove_order_photo(uuid),
  private.record_signature(uuid, text, text),
  private.record_no_signature(uuid, text)
to authenticated;

-- ---------------------------------------------------------------------------
-- Public wrappers (security invoker), reachable through PostgREST RPC.
-- ---------------------------------------------------------------------------
create function public.accept_order(p_order_id uuid)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.accept_order(p_order_id);
$$;

create function public.request_decline(p_order_id uuid, p_reason text)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.request_decline(p_order_id, p_reason);
$$;

create function public.start_work(p_order_id uuid)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.start_work(p_order_id);
$$;

create function public.finish_work(p_order_id uuid)
returns public.order_status
language sql security invoker
set search_path = ''
as $$
  select private.finish_work(p_order_id);
$$;

create function public.start_break()
returns uuid
language sql security invoker
set search_path = ''
as $$
  select private.start_break();
$$;

create function public.end_break()
returns void
language sql security invoker
set search_path = ''
as $$
  select private.end_break();
$$;

create function public.set_checklist_item(p_item_id uuid, p_done boolean)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.set_checklist_item(p_item_id, p_done);
$$;

create function public.set_my_comment(p_order_id uuid, p_comment text)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.set_my_comment(p_order_id, p_comment);
$$;

create function public.add_order_photo(p_order_id uuid, p_storage_path text)
returns uuid
language sql security invoker
set search_path = ''
as $$
  select private.add_order_photo(p_order_id, p_storage_path);
$$;

create function public.remove_order_photo(p_photo_id uuid)
returns text
language sql security invoker
set search_path = ''
as $$
  select private.remove_order_photo(p_photo_id);
$$;

create function public.record_signature(
  p_order_id uuid,
  p_storage_path text,
  p_signer_name text
)
returns text
language sql security invoker
set search_path = ''
as $$
  select private.record_signature(p_order_id, p_storage_path, p_signer_name);
$$;

create function public.record_no_signature(p_order_id uuid, p_reason text)
returns text
language sql security invoker
set search_path = ''
as $$
  select private.record_no_signature(p_order_id, p_reason);
$$;

revoke all on function
  public.accept_order(uuid),
  public.request_decline(uuid, text),
  public.start_work(uuid),
  public.finish_work(uuid),
  public.start_break(),
  public.end_break(),
  public.set_checklist_item(uuid, boolean),
  public.set_my_comment(uuid, text),
  public.add_order_photo(uuid, text),
  public.remove_order_photo(uuid),
  public.record_signature(uuid, text, text),
  public.record_no_signature(uuid, text)
from public, anon, service_role;

grant execute on function
  public.accept_order(uuid),
  public.request_decline(uuid, text),
  public.start_work(uuid),
  public.finish_work(uuid),
  public.start_break(),
  public.end_break(),
  public.set_checklist_item(uuid, boolean),
  public.set_my_comment(uuid, text),
  public.add_order_photo(uuid, text),
  public.remove_order_photo(uuid),
  public.record_signature(uuid, text, text),
  public.record_no_signature(uuid, text)
to authenticated;
