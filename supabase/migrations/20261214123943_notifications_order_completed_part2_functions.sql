-- Workdeck: managers are notified when a technician completes an order (PRD 9, A-85).
-- Source: docs/DB.md sections 3.2, 8.1, 8.3; apps/mobile/tasks/008-FIXES.DONE.md (F29).
--
-- An order completes in private.refresh_order_status, once, on the change from
-- in_progress to completed. Following DB.md 8.1 (step 6), each technician write that can
-- cause that change sends the notification itself:
--   finish_work           the last Finish, when a signature or reason already exists
--   record_signature      the signature that closes an order where everyone has finished
--   record_no_signature   the same with a reason, on the technician path only
-- A manager's finish_work_on_behalf and the manager path of record_no_signature send
-- nothing (A-85). A correction in the 1-hour window sends nothing either, because the
-- order was already completed (DB.md 12).
--
-- The three bodies are the live definitions, unchanged apart from the lines that read the
-- new status and call private.notify_order_completed.

-- ---------------------------------------------------------------------------
-- notify_order_completed: "Work order completed" to the company's active managers.
-- Runs inside the caller's security definer function, like private.notify.
-- ---------------------------------------------------------------------------
create function private.notify_order_completed(p_order_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_order public.work_orders;
  v_managers uuid[];
begin
  select * into v_order
  from public.work_orders wo
  where wo.id = p_order_id;

  if not found then
    return;
  end if;

  select coalesce(array_agg(p.id), '{}')
  into v_managers
  from public.profiles p
  where p.company_id = v_order.company_id
    and p.role = 'manager'
    and p.deactivated_at is null;

  if cardinality(v_managers) > 0 then
    perform private.notify(
      v_managers,
      p_order_id,
      'order_completed',
      'Work order completed',
      private.order_notification_body(v_order.order_code, v_order.job_title, v_order.scheduled_start)
    );
  end if;
end;
$$;

revoke all on function private.notify_order_completed(uuid) from public;

-- ---------------------------------------------------------------------------
-- finish_work: own state working or on_break; order in_progress.
-- Returns the order status so the app can prompt for a signature (A-12).
-- ---------------------------------------------------------------------------
create or replace function private.finish_work(p_order_id uuid)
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

  -- The order was in_progress above, so completed here is the change (A-85).
  v_status := private.refresh_order_status(p_order_id);

  if v_status = 'completed' then
    perform private.notify_order_completed(p_order_id);
  end if;

  return v_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- record_signature: field edits open. Returns the replaced file's path, or null.
-- ---------------------------------------------------------------------------
create or replace function private.record_signature(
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
  v_new_status public.order_status;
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

  v_new_status := private.refresh_order_status(p_order_id);

  -- A correction on a completed order sends nothing (A-85).
  if v_status = 'in_progress' and v_new_status = 'completed' then
    perform private.notify_order_completed(p_order_id);
  end if;

  -- Never hand back the file that is now current.
  return case when v_old_path is distinct from v_path then v_old_path end;
end;
$$;

-- ---------------------------------------------------------------------------
-- record_no_signature: field edits open for a technician; a manager of the company on an
-- in_progress order where everyone has finished. Returns the replaced file's path, or null.
-- ---------------------------------------------------------------------------
create or replace function private.record_no_signature(p_order_id uuid, p_reason text)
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
  v_new_status public.order_status;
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

  v_new_status := private.refresh_order_status(p_order_id);

  -- Only a technician's write notifies, and a correction sends nothing (A-85).
  if v_technician is not null and v_status = 'in_progress' and v_new_status = 'completed' then
    perform private.notify_order_completed(p_order_id);
  end if;

  return v_old_path;
end;
$$;
