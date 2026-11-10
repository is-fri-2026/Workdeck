-- Replace account_assert_can_create body (same signature, no drop needed)
create or replace function public.account_assert_can_create(
  p_actor_id uuid, p_role public.app_role, p_company_id uuid, p_count integer default 1
)
returns void
language plpgsql stable
set search_path = ''
as $$
declare v_active integer := 0;
begin
  if p_count is null or p_count < 0 then raise exception 'invalid_input'; end if;
  if p_role = 'manager' then
    perform private.assert_system_admin(p_actor_id);
    if p_company_id is not null then
      if not exists (select 1 from public.companies c where c.id = p_company_id) then raise exception 'company_not_found'; end if;
      select count(*) into v_active from public.profiles p where p.company_id = p_company_id and p.role = 'manager' and p.deactivated_at is null;
    end if;
    if v_active + p_count > 3 then raise exception 'manager_limit_reached'; end if;
  elsif p_role = 'technician' then
    perform private.assert_company_manager(p_actor_id, p_company_id);
  else
    raise exception 'not_authorized';
  end if;
end;
$$;
