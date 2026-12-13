-- Workdeck: Manager finishes work on a technician's behalf (MGR-11, AC-9).
-- Allowed once the appointment start has passed, on a waiting, scheduled or
-- in_progress order (A-13). Entered times count in statistics like measured
-- times (PRD 8), and started_by / finished_by show the manager entered them.
-- Nobody is notified (PRD 9, A-83).
-- Source: docs/DB.md sections 8.1, 8.2;
-- apps/web/tasks/011-MANAGER-FINISH-ON-BEHALF.TODO.md.

-- ----------------------------------------------------------------------
-- 8.2 finish_work_on_behalf
-- ----------------------------------------------------------------------

create or replace function private.finish_work_on_behalf(
  p_order_id uuid,
  p_technician_id uuid,
  p_finished_at timestamptz,
  p_started_at timestamptz default null,
  p_no_signature_reason text default null
)
returns public.order_status
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_actor uuid;
  v_order public.work_orders;
  v_technician public.order_technicians;
  v_started_at timestamptz;
  v_reason text := nullif(btrim(coalesce(p_no_signature_reason, '')), '');
  v_last_part boolean;
begin
  -- 1. Identity.
  v_company_id := private.managed_company_id();
  v_actor := auth.uid();
  if v_company_id is null or v_actor is null then
    raise exception 'not_authorized';
  end if;

  if p_order_id is null or p_technician_id is null or p_finished_at is null then
    raise exception 'invalid_input';
  end if;

  -- 2. Locks: the order, then its rows, the same order as the other order functions.
  select * into v_order
  from public.work_orders wo
  where wo.id = p_order_id and wo.company_id = v_company_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;

  select * into v_technician
  from public.order_technicians ot
  where ot.work_order_id = p_order_id and ot.technician_id = p_technician_id
  for update;

  if not found then
    raise exception 'invalid_technician';
  end if;

  -- 3. State checks, read after the locks, so a concurrent Finish stops here.
  if v_order.status not in ('waiting', 'scheduled', 'in_progress')
    or v_technician.work_state = 'finished' then
    raise exception 'invalid_order_state';
  end if;

  if now() < v_order.scheduled_start then
    raise exception 'appointment_not_started';
  end if;

  -- 4. Start time: entered only when the technician never pressed Start.
  if v_technician.work_state = 'not_started' then
    if p_started_at is null then
      raise exception 'invalid_input';
    end if;
    v_started_at := p_started_at;
  else
    if p_started_at is not null then
      -- The technician started in the meantime.
      raise exception 'invalid_order_state';
    end if;
    v_started_at := v_technician.started_at;
  end if;

  -- 5. Finish time.
  if p_finished_at > now() or p_finished_at < v_started_at then
    raise exception 'invalid_time';
  end if;

  -- 6. Last part check, before any write.
  v_last_part := not exists (
      select 1 from public.order_technicians ot
      where ot.work_order_id = p_order_id
        and ot.technician_id <> p_technician_id
        and ot.work_state <> 'finished'
    )
    and not exists (
      select 1 from public.order_signatures s where s.work_order_id = p_order_id
    );

  if v_last_part and v_reason is null then
    raise exception 'no_signature_reason_required';
  end if;

  -- 7. The open break on this order ends at the finish, or at its own start if later.
  update public.technician_breaks b
  set ended_at = greatest(p_finished_at, b.started_at)
  where b.technician_id = p_technician_id
    and b.work_order_id = p_order_id
    and b.ended_at is null;

  -- 8. A pending decline request closes as rejected.
  update public.order_decline_requests dr
  set status = 'rejected', decided_by = v_actor, decided_at = now()
  where dr.work_order_id = p_order_id
    and dr.technician_id = p_technician_id
    and dr.status = 'pending';

  -- 9. The technician row. work_seconds is computed like a measured finish (PRD 8).
  update public.order_technicians ot
  set
    confirmation = 'accepted',
    confirmed_at = coalesce(ot.confirmed_at, now()),
    work_state = 'finished',
    started_at = v_started_at,
    started_by = coalesce(ot.started_by, v_actor),
    finished_at = p_finished_at,
    finished_by = v_actor,
    work_seconds = private.personal_work_seconds(p_technician_id, v_started_at, p_finished_at)
  where ot.work_order_id = p_order_id and ot.technician_id = p_technician_id;

  -- 10. The last part with no signature: the manager's reason.
  if v_last_part then
    insert into public.order_signatures (
      work_order_id, company_id, storage_path, signer_name, no_signature_reason,
      recorded_by, recorded_at
    )
    values (p_order_id, v_company_id, null, null, v_reason, v_actor, now());
  end if;

  -- 11. in_progress or completed. The order's started_at becomes the earliest start.
  return private.refresh_order_status(p_order_id);
end;
$$;

revoke all on function private.finish_work_on_behalf(uuid, uuid, timestamptz, timestamptz, text) from public;
grant execute on function private.finish_work_on_behalf(uuid, uuid, timestamptz, timestamptz, text) to authenticated;

-- Thin security invoker wrapper in public (section 8.1).

create or replace function public.finish_work_on_behalf(
  p_order_id uuid,
  p_technician_id uuid,
  p_finished_at timestamptz,
  p_started_at timestamptz default null,
  p_no_signature_reason text default null
)
returns public.order_status
language sql security invoker
set search_path = ''
as $$
  select private.finish_work_on_behalf(
    p_order_id, p_technician_id, p_finished_at, p_started_at, p_no_signature_reason
  );
$$;

revoke all on function public.finish_work_on_behalf(uuid, uuid, timestamptz, timestamptz, text) from public, anon, service_role;
grant execute on function public.finish_work_on_behalf(uuid, uuid, timestamptz, timestamptz, text) to authenticated;
