-- ----------------------------------------------------------------------
-- 8.5 get_team_technicians (security invoker, read function)
-- ----------------------------------------------------------------------

create function public.get_team_technicians(
  p_day_from timestamptz,
  p_day_to timestamptz,
  p_search text default null,
  p_availability public.availability_state default null,
  p_specialization text default null,
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid,
  full_name text,
  email text,
  phone text,
  specializations text[],
  availability public.availability_state,
  today_orders integer,
  today_in_progress integer,
  total_count integer
)
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_search text;
  v_limit integer;
begin
  v_company_id := (select private.managed_company_id());
  if v_company_id is null then
    return;
  end if;

  v_search := nullif(lower(btrim(p_search)), '');
  v_limit := greatest(1, least(coalesce(p_limit, 12), 50));

  return query
  with techs as (
    select
      p.id,
      p.full_name,
      p.email,
      p.phone,
      p.specializations,
      ta.availability
    from public.profiles p
    join public.technician_availability ta on ta.technician_id = p.id
    where p.company_id = v_company_id
      and p.role = 'technician'
      and p.deactivated_at is null
      and (
        v_search is null
        or strpos(lower(p.full_name), v_search) > 0
        or strpos(lower(p.email), v_search) > 0
        or strpos(regexp_replace(lower(coalesce(p.phone, '')), '[[:space:]-]+', '', 'g'),
                  regexp_replace(v_search, '[[:space:]-]+', '', 'g')) > 0
        or exists (
          select 1 from unnest(p.specializations) as s(val)
          where strpos(lower(s.val), v_search) > 0
        )
      )
      and (p_availability is null or ta.availability = p_availability)
      and (
        p_specialization is null
        or exists (
          select 1 from unnest(p.specializations) as s(val)
          where lower(s.val) = lower(p_specialization)
        )
      )
  ),
  orders as (
    select
      ot.technician_id,
      count(*)::integer as today_orders,
      count(*) filter (where wo.status = 'in_progress')::integer as today_in_progress
    from public.order_technicians ot
    join public.work_orders wo on wo.id = ot.work_order_id
    where wo.company_id = v_company_id
      and wo.scheduled_start >= p_day_from
      and wo.scheduled_start < p_day_to
      and wo.status <> 'cancelled'
    group by ot.technician_id
  ),
  total as (
    select count(*)::integer as cnt from techs
  )
  select
    t.id,
    t.full_name,
    t.email,
    t.phone,
    t.specializations,
    t.availability,
    coalesce(o.today_orders, 0),
    coalesce(o.today_in_progress, 0),
    total.cnt
  from techs t
  cross join total
  left join orders o on o.technician_id = t.id
  order by lower(t.full_name), t.id
  limit v_limit
  offset greatest(0, coalesce(p_offset, 0));
end;
$$;

revoke all on function
  public.get_team_technicians(timestamptz, timestamptz, text, public.availability_state, text, integer, integer)
from public, anon, service_role;

grant execute on function
  public.get_team_technicians(timestamptz, timestamptz, text, public.availability_state, text, integer, integer)
to authenticated;
