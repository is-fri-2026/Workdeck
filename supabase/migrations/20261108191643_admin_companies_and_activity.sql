-- Workdeck: Administrator dashboard. Company details and codes, manager phone,
-- the activity log, the sign-in trigger, the service-only account functions,
-- and the administrator's read and write functions.
-- Source: docs/DB.md sections 3.3, 3.11, 4.3, 4.4, 5.3, 8.1, 8.6, and 8.7;
-- apps/web/tasks/002-ADMIN-DASHBOARD.TODO.md.
--
-- companies has no rows when this runs, so the new not-null columns need no default.

-- ----------------------------------------------------------------------
-- 3.3 Companies and profiles: new columns
-- ----------------------------------------------------------------------

alter table public.companies
  add column company_number integer generated always as identity;

alter table public.companies
  add column company_code text generated always as (
    'CMP-' || lpad(company_number::text, greatest(5, length(company_number::text)), '0')
  ) stored;

alter table public.companies
  add column industry text not null,
  add column country_code text not null,
  add column city text not null,
  add column address text not null,
  add column phone text not null,
  add column email text not null,
  add column working_days smallint[],
  add column work_start time,
  add column work_end time,
  add column updated_at timestamptz not null default now();

alter table public.companies
  add constraint companies_company_number_key unique (company_number),
  add constraint companies_name_length check (length(name) <= 200),
  add constraint companies_industry_length check (length(btrim(industry)) between 1 and 100),
  add constraint companies_country_code_format check (country_code ~ '^[A-Z]{2}$'),
  add constraint companies_city_length check (length(btrim(city)) between 1 and 100),
  add constraint companies_address_length check (length(btrim(address)) between 1 and 200),
  -- International format: +, the country code, then digits (decision 23).
  add constraint companies_phone_format check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  add constraint companies_email_format check (
    length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+$'
  ),
  -- ISO weekdays, 1 = Monday. Null, or a non-empty set without repeats.
  add constraint companies_working_days_valid check (
    working_days is null
    or (
      array_ndims(working_days) = 1
      and cardinality(working_days) between 1 and 7
      and working_days <@ '{1,2,3,4,5,6,7}'::smallint[]
      and array_position(working_days, null) is null
    )
  ),
  add constraint companies_work_hours_valid check (
    (work_start is null) = (work_end is null)
    and (work_end is null or work_end > work_start)
  );

-- Only the administrator's edits move updated_at, not the order counter.
create trigger companies_set_updated_at
before update of name, industry, country_code, city, address, phone, email,
  working_days, work_start, work_end
on public.companies
for each row execute function private.set_updated_at();

alter table public.profiles
  add column phone text,
  add constraint profiles_phone_format check (
    phone is null or phone ~ '^\+[1-9][0-9]{6,14}$'
  );

-- ----------------------------------------------------------------------
-- 3.11 Activity log (a platform table: the exception to design rule 1)
-- ----------------------------------------------------------------------

-- Role-neutral, so the manager task logs technician events without a change.
create type public.activity_action as enum (
  'company_created',
  'company_updated',
  'user_created',
  'user_deactivated',
  'password_reset',
  'password_changed',
  'signed_in'
);

-- Snapshots keep each entry readable after the company or person is deleted
-- (decision 20). clock_timestamp() keeps entries written in one transaction
-- in the order they happened.
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  action public.activity_action not null,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_name text not null,
  actor_role public.app_role not null,
  company_id uuid references public.companies (id) on delete set null,
  company_name text,
  company_code text,
  target_user_id uuid references public.profiles (id) on delete set null,
  target_name text,
  target_role public.app_role,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default clock_timestamp(),
  constraint activity_logs_company_snapshot check (
    company_id is null or (company_name is not null and company_code is not null)
  ),
  constraint activity_logs_target_snapshot check (
    target_user_id is null or (target_name is not null and target_role is not null)
  ),
  constraint activity_logs_details_object check (jsonb_typeof(details) = 'object')
);

create index activity_logs_created_idx on public.activity_logs (created_at desc);
create index activity_logs_company_created_idx on public.activity_logs (company_id, created_at desc);
create index activity_logs_actor_idx on public.activity_logs (actor_id);
create index activity_logs_target_user_idx on public.activity_logs (target_user_id);

-- 4.3 Grants. Apps read through RLS. Only database functions write.
revoke all on table public.activity_logs from anon, authenticated, service_role;
grant select on table public.activity_logs to authenticated;
grant select, insert on table public.activity_logs to service_role;

-- 4.4 Row Level Security. Only the system administrator reads the log (P-1).
alter table public.activity_logs enable row level security;

create policy activity_logs_select on public.activity_logs
for select to authenticated
using ((select private.is_system_admin()));

-- ----------------------------------------------------------------------
-- Private helpers (owner and service_role only)
-- ----------------------------------------------------------------------

-- Spaces and dashes are removed before saving (decision 23).
create function private.normalize_phone(p_phone text)
returns text
language sql immutable
set search_path = ''
as $$
  select nullif(regexp_replace(btrim(p_phone), '[[:space:]-]+', '', 'g'), '');
$$;

-- Sorted, without repeats. An empty selection means no working days.
create function private.normalize_weekdays(p_days smallint[])
returns smallint[]
language sql immutable
set search_path = ''
as $$
  select case
    when p_days is null or cardinality(p_days) = 0 then null
    else array(select distinct d from unnest(p_days) as u(d) order by d)
  end;
$$;

-- private.is_system_admin() reads auth.uid(), which is null under the secret
-- key, so service-only functions check the actor from the verified JWT here.
create function private.assert_system_admin(p_actor_id uuid)
returns void
language plpgsql stable
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles p
    where p.id = p_actor_id
      and p.role = 'system_admin'
      and p.deactivated_at is null
      and not p.must_change_password
  ) then
    raise exception 'not_authorized';
  end if;
end;
$$;

-- Writes one entry in the caller's transaction, with name snapshots.
create function private.log_activity(
  p_action public.activity_action,
  p_actor_id uuid,
  p_company_id uuid default null,
  p_target_user_id uuid default null,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.activity_logs (
    action, actor_id, actor_name, actor_role,
    company_id, company_name, company_code,
    target_user_id, target_name, target_role,
    details
  )
  select
    p_action, a.id, a.full_name, a.role,
    c.id, c.name, c.company_code,
    t.id, t.full_name, t.role,
    coalesce(p_details, '{}'::jsonb)
  from public.profiles a
  left join public.companies c on c.id = p_company_id
  left join public.profiles t on t.id = p_target_user_id
  where a.id = p_actor_id;

  if not found then
    raise exception 'not_authorized';
  end if;
end;
$$;

revoke all on function
  private.normalize_phone(text),
  private.normalize_weekdays(smallint[]),
  private.assert_system_admin(uuid),
  private.log_activity(public.activity_action, uuid, uuid, uuid, jsonb)
from public;

grant execute on function
  private.normalize_phone(text),
  private.normalize_weekdays(smallint[]),
  private.assert_system_admin(uuid),
  private.log_activity(public.activity_action, uuid, uuid, uuid, jsonb)
to service_role;

-- ----------------------------------------------------------------------
-- 5.3 Auth triggers: manager sign-ins
-- ----------------------------------------------------------------------

-- Auth writes last_sign_in_at on sign-in and not on token refresh (checked on
-- 2026-11-08), so no client can fake or skip the entry. Only managers are
-- logged (decision 22). A logging failure must never block a sign-in.
create function private.log_sign_in()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_company_id uuid;
begin
  select p.company_id into v_company_id
  from public.profiles p
  where p.id = new.id
    and p.role = 'manager';

  if found then
    perform private.log_activity('signed_in', new.id, v_company_id);
  end if;

  return null;
exception
  when others then
    raise warning 'log_sign_in failed for %: %', new.id, sqlerrm;
    return null;
end;
$$;

revoke all on function private.log_sign_in() from public;

create trigger on_auth_user_signed_in
after update of last_sign_in_at on auth.users
for each row
when (old.last_sign_in_at is distinct from new.last_sign_in_at)
execute function private.log_sign_in();

-- ----------------------------------------------------------------------
-- 8.6 Service-only functions
-- Edge Functions call these with the secret key. p_actor_id comes from the
-- verified JWT. The administrator manages companies and managers. The manager
-- task adds the technician branch to the account functions.
-- ----------------------------------------------------------------------

-- Runs before any Auth user is created. p_company_id is null for a new company.
create function public.account_assert_can_create(
  p_actor_id uuid,
  p_role public.app_role,
  p_company_id uuid,
  p_count integer default 1
)
returns void
language plpgsql stable
set search_path = ''
as $$
declare
  v_active integer := 0;
begin
  perform private.assert_system_admin(p_actor_id);

  if p_role is distinct from 'manager' then
    raise exception 'not_authorized';
  end if;

  if p_count is null or p_count < 0 then
    raise exception 'invalid_input';
  end if;

  if p_company_id is not null then
    if not exists (select 1 from public.companies c where c.id = p_company_id) then
      raise exception 'company_not_found';
    end if;

    select count(*) into v_active
    from public.profiles p
    where p.company_id = p_company_id
      and p.role = 'manager'
      and p.deactivated_at is null;
  end if;

  -- At most 3 active managers per company (decision 12).
  if v_active + p_count > 3 then
    raise exception 'manager_limit_reached';
  end if;
end;
$$;

-- One transaction: the company, its managers' profiles, and the log entries.
-- p_managers is [{ "user_id", "full_name", "email", "phone" }], at most 3.
create function public.company_create(
  p_actor_id uuid,
  p_name text,
  p_industry text,
  p_country_code text,
  p_city text,
  p_address text,
  p_phone text,
  p_email text,
  p_working_days smallint[] default null,
  p_work_start time default null,
  p_work_end time default null,
  p_managers jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_company_id uuid;
  v_managers jsonb := coalesce(p_managers, '[]'::jsonb);
  v_manager jsonb;
  v_user_id uuid;
begin
  perform private.assert_system_admin(p_actor_id);

  if jsonb_typeof(v_managers) <> 'array' then
    raise exception 'invalid_input';
  end if;

  if jsonb_array_length(v_managers) > 3 then
    raise exception 'manager_limit_reached';
  end if;

  begin
    insert into public.companies (
      name, industry, country_code, city, address, phone, email,
      working_days, work_start, work_end
    )
    values (
      btrim(p_name),
      btrim(p_industry),
      upper(btrim(p_country_code)),
      btrim(p_city),
      btrim(p_address),
      private.normalize_phone(p_phone),
      lower(btrim(p_email)),
      private.normalize_weekdays(p_working_days),
      p_work_start,
      p_work_end
    )
    returning id into v_company_id;

    perform private.log_activity('company_created', p_actor_id, v_company_id);

    for v_manager in select value from jsonb_array_elements(v_managers)
    loop
      v_user_id := (v_manager ->> 'user_id')::uuid;

      insert into public.profiles (
        id, company_id, role, full_name, email, phone, must_change_password
      )
      values (
        v_user_id,
        v_company_id,
        'manager',
        btrim(v_manager ->> 'full_name'),
        lower(btrim(v_manager ->> 'email')),
        private.normalize_phone(v_manager ->> 'phone'),
        true
      );

      perform private.log_activity('user_created', p_actor_id, v_company_id, v_user_id);
    end loop;
  exception
    when check_violation or not_null_violation or foreign_key_violation
      or unique_violation or invalid_text_representation then
      raise exception 'invalid_input';
  end;

  return v_company_id;
end;
$$;

-- Adds a manager to an existing company. The row lock serializes concurrent
-- additions, so the limit holds even for parallel calls.
create function public.account_create_profile(
  p_actor_id uuid,
  p_user_id uuid,
  p_role public.app_role,
  p_company_id uuid,
  p_full_name text,
  p_email text,
  p_phone text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_active integer;
begin
  perform private.assert_system_admin(p_actor_id);

  if p_role is distinct from 'manager' then
    raise exception 'not_authorized';
  end if;

  perform 1 from public.companies c where c.id = p_company_id for update;
  if not found then
    raise exception 'company_not_found';
  end if;

  select count(*) into v_active
  from public.profiles p
  where p.company_id = p_company_id
    and p.role = 'manager'
    and p.deactivated_at is null;

  if v_active >= 3 then
    raise exception 'manager_limit_reached';
  end if;

  begin
    insert into public.profiles (
      id, company_id, role, full_name, email, phone, must_change_password
    )
    values (
      p_user_id,
      p_company_id,
      'manager',
      btrim(p_full_name),
      lower(btrim(p_email)),
      private.normalize_phone(p_phone),
      true
    );
  exception
    when check_violation or not_null_violation or foreign_key_violation
      or unique_violation then
      raise exception 'invalid_input';
  end;

  perform private.log_activity('user_created', p_actor_id, p_company_id, p_user_id);
end;
$$;

-- Deactivated accounts are not manageable.
create function public.account_assert_manageable(p_actor_id uuid, p_target_id uuid)
returns void
language plpgsql stable
set search_path = ''
as $$
begin
  perform private.assert_system_admin(p_actor_id);

  if not exists (
    select 1
    from public.profiles t
    where t.id = p_target_id
      and t.role = 'manager'
      and t.deactivated_at is null
  ) then
    raise exception 'not_authorized';
  end if;
end;
$$;

-- Runs after the new password is set, because the Auth trigger clears the flag.
create function public.account_mark_password_temporary(p_actor_id uuid, p_target_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_company_id uuid;
begin
  perform public.account_assert_manageable(p_actor_id, p_target_id);

  update public.profiles p
  set must_change_password = true
  where p.id = p_target_id
  returning p.company_id into v_company_id;

  perform private.log_activity('password_reset', p_actor_id, v_company_id, p_target_id);
end;
$$;

-- Idempotent: an already deactivated manager is left as is and logged once,
-- so the Edge Function can retry a failed ban.
create function public.account_deactivate(p_actor_id uuid, p_target_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_company_id uuid;
begin
  perform private.assert_system_admin(p_actor_id);

  if not exists (
    select 1 from public.profiles t where t.id = p_target_id and t.role = 'manager'
  ) then
    raise exception 'not_authorized';
  end if;

  update public.profiles p
  set deactivated_at = now()
  where p.id = p_target_id
    and p.deactivated_at is null
  returning p.company_id into v_company_id;

  if found then
    perform private.log_activity('user_deactivated', p_actor_id, v_company_id, p_target_id);
  end if;
end;
$$;

-- Logs a manager's own password change (decision 22). Other roles write nothing.
create function public.account_log_password_changed(p_actor_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_company_id uuid;
begin
  select p.company_id into v_company_id
  from public.profiles p
  where p.id = p_actor_id
    and p.role = 'manager';

  if found then
    perform private.log_activity('password_changed', p_actor_id, v_company_id);
  end if;
end;
$$;

revoke all on function
  public.account_assert_can_create(uuid, public.app_role, uuid, integer),
  public.company_create(uuid, text, text, text, text, text, text, text, smallint[], time, time, jsonb),
  public.account_create_profile(uuid, uuid, public.app_role, uuid, text, text, text),
  public.account_assert_manageable(uuid, uuid),
  public.account_mark_password_temporary(uuid, uuid),
  public.account_deactivate(uuid, uuid),
  public.account_log_password_changed(uuid)
from public, anon, authenticated, service_role;

grant execute on function
  public.account_assert_can_create(uuid, public.app_role, uuid, integer),
  public.company_create(uuid, text, text, text, text, text, text, text, smallint[], time, time, jsonb),
  public.account_create_profile(uuid, uuid, public.app_role, uuid, text, text, text),
  public.account_assert_manageable(uuid, uuid),
  public.account_mark_password_temporary(uuid, uuid),
  public.account_deactivate(uuid, uuid),
  public.account_log_password_changed(uuid)
to service_role;

-- ----------------------------------------------------------------------
-- 8.7 Administrator functions called from the web app
-- Two layers (section 8.1). Identity comes from private.is_system_admin().
-- ----------------------------------------------------------------------

-- Compares the stored and new values. With no change it writes nothing and
-- returns an empty array. Otherwise it returns the changed field names.
create function private.update_company(
  p_company_id uuid,
  p_name text,
  p_industry text,
  p_country_code text,
  p_city text,
  p_address text,
  p_phone text,
  p_email text,
  p_working_days smallint[] default null,
  p_work_start time default null,
  p_work_end time default null
)
returns text[]
language plpgsql security definer
set search_path = ''
as $$
declare
  v_old public.companies;
  v_new public.companies;
  v_changed text[] := '{}';
  v_details jsonb;
begin
  if not private.is_system_admin() then
    raise exception 'not_authorized';
  end if;

  select * into v_old
  from public.companies c
  where c.id = p_company_id
  for update;

  if not found then
    raise exception 'company_not_found';
  end if;

  v_new := v_old;
  v_new.name := btrim(p_name);
  v_new.industry := btrim(p_industry);
  v_new.country_code := upper(btrim(p_country_code));
  v_new.city := btrim(p_city);
  v_new.address := btrim(p_address);
  v_new.phone := private.normalize_phone(p_phone);
  v_new.email := lower(btrim(p_email));
  v_new.working_days := private.normalize_weekdays(p_working_days);
  v_new.work_start := p_work_start;
  v_new.work_end := p_work_end;

  if v_new.name is distinct from v_old.name then v_changed := array_append(v_changed, 'name'); end if;
  if v_new.industry is distinct from v_old.industry then v_changed := array_append(v_changed, 'industry'); end if;
  if v_new.country_code is distinct from v_old.country_code then v_changed := array_append(v_changed, 'country_code'); end if;
  if v_new.city is distinct from v_old.city then v_changed := array_append(v_changed, 'city'); end if;
  if v_new.address is distinct from v_old.address then v_changed := array_append(v_changed, 'address'); end if;
  if v_new.phone is distinct from v_old.phone then v_changed := array_append(v_changed, 'phone'); end if;
  if v_new.email is distinct from v_old.email then v_changed := array_append(v_changed, 'email'); end if;
  if v_new.working_days is distinct from v_old.working_days then
    v_changed := array_append(v_changed, 'working_days');
  end if;
  if (v_new.work_start, v_new.work_end) is distinct from (v_old.work_start, v_old.work_end) then
    v_changed := array_append(v_changed, 'working_hours');
  end if;

  if cardinality(v_changed) = 0 then
    return v_changed;
  end if;

  begin
    update public.companies c
    set
      name = v_new.name,
      industry = v_new.industry,
      country_code = v_new.country_code,
      city = v_new.city,
      address = v_new.address,
      phone = v_new.phone,
      email = v_new.email,
      working_days = v_new.working_days,
      work_start = v_new.work_start,
      work_end = v_new.work_end
    where c.id = p_company_id;
  exception
    when check_violation or not_null_violation then
      raise exception 'invalid_input';
  end;

  v_details := jsonb_build_object('changed_fields', to_jsonb(v_changed));
  if 'name' = any (v_changed) then
    v_details := v_details || jsonb_build_object('previous_name', v_old.name);
  end if;

  perform private.log_activity(
    'company_updated', (select auth.uid()), p_company_id, null, v_details
  );

  return v_changed;
end;
$$;

-- Dashboard cards: active managers and technicians. The administrator is not counted.
create function private.get_admin_overview()
returns table (company_count integer, manager_count integer, technician_count integer)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not private.is_system_admin() then
    raise exception 'not_authorized';
  end if;

  return query
  select
    (select count(*)::integer from public.companies),
    (
      select count(*)::integer
      from public.profiles p
      where p.role = 'manager' and p.deactivated_at is null
    ),
    (
      select count(*)::integer
      from public.profiles p
      where p.role = 'technician' and p.deactivated_at is null
    );
end;
$$;

-- Company rows with active manager names and counts. The administrator cannot
-- read technician rows, so technicians are returned as a number only.
create function private.get_admin_companies(
  p_company_id uuid default null,
  p_search text default null,
  p_has_manager boolean default null
)
returns table (
  id uuid,
  company_code text,
  name text,
  industry text,
  country_code text,
  city text,
  address text,
  phone text,
  email text,
  working_days smallint[],
  work_start time,
  work_end time,
  created_at timestamptz,
  manager_count integer,
  manager_names text[],
  technician_count integer
)
language plpgsql stable security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_search text := nullif(lower(btrim(p_search)), '');
begin
  if not private.is_system_admin() then
    raise exception 'not_authorized';
  end if;

  return query
  select
    c.id,
    c.company_code,
    c.name,
    c.industry,
    c.country_code,
    c.city,
    c.address,
    c.phone,
    c.email,
    c.working_days,
    c.work_start,
    c.work_end,
    c.created_at,
    m.active_managers,
    coalesce(m.names, '{}'::text[]),
    t.active_technicians
  from public.companies c
  cross join lateral (
    select
      count(*)::integer as active_managers,
      array_agg(p.full_name order by p.created_at, p.full_name) as names
    from public.profiles p
    where p.company_id = c.id
      and p.role = 'manager'
      and p.deactivated_at is null
  ) m
  cross join lateral (
    select count(*)::integer as active_technicians
    from public.profiles p
    where p.company_id = c.id
      and p.role = 'technician'
      and p.deactivated_at is null
  ) t
  where (p_company_id is null or c.id = p_company_id)
    -- strpos needs no LIKE escaping.
    and (
      v_search is null
      or strpos(lower(c.name), v_search) > 0
      or strpos(lower(c.company_code), v_search) > 0
    )
    and (p_has_manager is null or (m.active_managers > 0) = p_has_manager)
  order by c.created_at desc, c.company_number desc;
end;
$$;

revoke all on function
  private.update_company(uuid, text, text, text, text, text, text, text, smallint[], time, time),
  private.get_admin_overview(),
  private.get_admin_companies(uuid, text, boolean)
from public;

grant execute on function
  private.update_company(uuid, text, text, text, text, text, text, text, smallint[], time, time),
  private.get_admin_overview(),
  private.get_admin_companies(uuid, text, boolean)
to authenticated;

create function public.update_company(
  p_company_id uuid,
  p_name text,
  p_industry text,
  p_country_code text,
  p_city text,
  p_address text,
  p_phone text,
  p_email text,
  p_working_days smallint[] default null,
  p_work_start time default null,
  p_work_end time default null
)
returns text[]
language sql security invoker
set search_path = ''
as $$
  select private.update_company(
    p_company_id, p_name, p_industry, p_country_code, p_city, p_address,
    p_phone, p_email, p_working_days, p_work_start, p_work_end
  );
$$;

create function public.get_admin_overview()
returns table (company_count integer, manager_count integer, technician_count integer)
language sql stable security invoker
set search_path = ''
as $$
  select * from private.get_admin_overview();
$$;

create function public.get_admin_companies(
  p_company_id uuid default null,
  p_search text default null,
  p_has_manager boolean default null
)
returns table (
  id uuid,
  company_code text,
  name text,
  industry text,
  country_code text,
  city text,
  address text,
  phone text,
  email text,
  working_days smallint[],
  work_start time,
  work_end time,
  created_at timestamptz,
  manager_count integer,
  manager_names text[],
  technician_count integer
)
language sql stable security invoker
set search_path = ''
as $$
  select * from private.get_admin_companies(p_company_id, p_search, p_has_manager);
$$;

revoke all on function
  public.update_company(uuid, text, text, text, text, text, text, text, smallint[], time, time),
  public.get_admin_overview(),
  public.get_admin_companies(uuid, text, boolean)
from public, anon, service_role;

grant execute on function
  public.update_company(uuid, text, text, text, text, text, text, text, smallint[], time, time),
  public.get_admin_overview(),
  public.get_admin_companies(uuid, text, boolean)
to authenticated;
