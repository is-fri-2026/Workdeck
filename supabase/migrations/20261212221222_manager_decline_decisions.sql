-- Workdeck: Manager decides a technician's decline request (MGR-10, AC-5).
-- Approval removes the technician, rejection makes them Accepted, and the
-- technician is notified (PRD 9, A-81, A-82).
-- Source: docs/DB.md sections 8.1, 8.2;
-- apps/web/tasks/010-MANAGER-APPROVAL.TODO.md.

-- ----------------------------------------------------------------------
-- 8.2 decide_decline_request: only while the request is pending, and the
-- order is waiting or scheduled (the same rule as request_decline, A-6).
-- ----------------------------------------------------------------------

create or replace function private.decide_decline_request(p_request_id uuid, p_approve boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_actor uuid;
  v_order_id uuid;
  v_order public.work_orders;
  v_request public.order_decline_requests;
  v_confirmation public.confirmation_state;
begin
  v_company_id := private.managed_company_id();
  v_actor := auth.uid();
  if v_company_id is null or v_actor is null then
    raise exception 'not_authorized';
  end if;

  if p_request_id is null or p_approve is null then
    raise exception 'invalid_input';
  end if;

  select dr.work_order_id into v_order_id
  from public.order_decline_requests dr
  where dr.id = p_request_id and dr.company_id = v_company_id;

  if not found then
    raise exception 'order_not_found';
  end if;

  -- The same lock order as the other order functions: the order, then its rows.
  select * into v_order
  from public.work_orders wo
  where wo.id = v_order_id and wo.company_id = v_company_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;

  select * into v_request
  from public.order_decline_requests dr
  where dr.id = p_request_id
  for update;

  select ot.confirmation into v_confirmation
  from public.order_technicians ot
  where ot.work_order_id = v_order_id and ot.technician_id = v_request.technician_id
  for update;

  -- Read after the locks, so a second manager deciding the same request stops here.
  if v_request.status is distinct from 'pending'
    or v_order.status not in ('waiting', 'scheduled')
    or v_confirmation is distinct from 'decline_requested' then
    raise exception 'invalid_order_state';
  end if;

  update public.order_decline_requests dr
  set
    status = case when p_approve then 'approved'::public.decline_status
                  else 'rejected'::public.decline_status end,
    decided_by = v_actor,
    decided_at = now()
  where dr.id = p_request_id;

  if p_approve then
    -- The history stays in order_decline_requests.
    delete from public.order_technicians ot
    where ot.work_order_id = v_order_id and ot.technician_id = v_request.technician_id;
  else
    update public.order_technicians ot
    set confirmation = 'accepted', confirmed_at = coalesce(ot.confirmed_at, now())
    where ot.work_order_id = v_order_id and ot.technician_id = v_request.technician_id;
  end if;

  perform private.refresh_order_status(v_order_id);

  perform private.notify(
    array[v_request.technician_id],
    v_order_id,
    case when p_approve then 'decline_approved'::public.notification_type
         else 'decline_rejected'::public.notification_type end,
    case when p_approve then 'Decline request approved' else 'Decline request rejected' end,
    private.order_notification_body(v_order.order_code, v_order.job_title, v_order.scheduled_start)
  );
end;
$$;

revoke all on function private.decide_decline_request(uuid, boolean) from public;
grant execute on function private.decide_decline_request(uuid, boolean) to authenticated;

-- Thin security invoker wrapper in public (section 8.1).

create or replace function public.decide_decline_request(p_request_id uuid, p_approve boolean)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.decide_decline_request(p_request_id, p_approve);
$$;

revoke all on function public.decide_decline_request(uuid, boolean) from public, anon, service_role;
grant execute on function public.decide_decline_request(uuid, boolean) to authenticated;
