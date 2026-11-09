-- Workdeck: get_order_team, the reference function for section 8 contracts.
-- Source: docs/DB.md section 8.

-- ----------------------------------------------------------------------
-- 8.1 Conventions
-- ----------------------------------------------------------------------

create function private.get_order_team(p_order_id uuid)
returns table (technician_id uuid, full_name text)
language sql stable security definer
set search_path = ''
as $$
  select p.id, p.full_name
  from public.order_technicians ot
  join public.profiles p on p.id = ot.technician_id
  where ot.work_order_id = p_order_id
    and exists (
      select 1 from public.order_technicians me
      where me.work_order_id = p_order_id
        and me.technician_id = private.active_technician_id()
    )
  order by p.full_name;
$$;

revoke all on function private.get_order_team(uuid) from public;
grant execute on function private.get_order_team(uuid) to authenticated;

create function public.get_order_team(p_order_id uuid)
returns table (technician_id uuid, full_name text)
language sql stable security invoker
set search_path = ''
as $$
  select * from private.get_order_team(p_order_id);
$$;

revoke all on function public.get_order_team(uuid) from public, anon, service_role;
grant execute on function public.get_order_team(uuid) to authenticated;
