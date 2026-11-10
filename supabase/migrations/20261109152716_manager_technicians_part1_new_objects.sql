-- Workdeck: Manager technicians. Specializations column, technician creation,
-- and the team read function.
-- Source: docs/DB.md sections 3.3, 8.5, 8.6, 9;
-- apps/web/tasks/003-MANAGER-TEAM.TODO.md.

-- ----------------------------------------------------------------------
-- 3.3 Specializations column (A-32)
-- ----------------------------------------------------------------------

-- 1 to 3 items, each trimmed and 1 to 50 characters long, with no
-- repeats that differ only in letter case.
create function private.valid_specializations(p_items text[])
returns boolean
language sql immutable
set search_path = ''
as $$
  select
    p_items is not null
    and array_ndims(p_items) = 1
    and cardinality(p_items) between 1 and 3
    and array_position(p_items, null) is null
    and (
      select bool_and(length(btrim(item)) between 1 and 50)
      from unnest(p_items) as u(item)
    )
    and (
      select count(distinct lower(btrim(item))) = count(*)
      from unnest(p_items) as u(item)
    );
$$;

revoke all on function private.valid_specializations(text[]) from public;
grant execute on function private.valid_specializations(text[]) to service_role;

alter table public.profiles
  add column specializations text[];

alter table public.profiles
  add constraint profiles_specializations_role
    check ((role = 'technician') = (specializations is not null)),
  add constraint profiles_specializations_valid
    check (specializations is null or private.valid_specializations(specializations));

-- ----------------------------------------------------------------------
-- Private helper: assert the actor is an active manager of a company
-- ----------------------------------------------------------------------

create function private.assert_company_manager(p_actor_id uuid, p_company_id uuid)
returns void
language plpgsql stable
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles p
    where p.id = p_actor_id
      and p.role = 'manager'
      and p.company_id = p_company_id
      and p.deactivated_at is null
      and not p.must_change_password
  ) then
    raise exception 'not_authorized';
  end if;
end;
$$;

revoke all on function private.assert_company_manager(uuid, uuid) from public;
grant execute on function private.assert_company_manager(uuid, uuid) to service_role;
