-- ADM-5, AC-18: the administrator permanently deletes a company after typing
-- its name (docs/db.md 8.6). The delete-company Edge Function calls these with
-- the secret key: prepare, remove the Storage files, delete, then remove the
-- Auth users. No new tables, so no RLS changes.

-- Checks the actor and the typed name before any file is removed. Returns the
-- IDs of every account in the company, deactivated ones included, so the Edge
-- Function can remove the Auth users after the rows are gone.
create function public.company_prepare_deletion(
  p_actor_id uuid,
  p_company_id uuid,
  p_confirm_name text
)
returns uuid[]
language plpgsql stable
set search_path = ''
as $$
declare
  v_name text;
begin
  perform private.assert_system_admin(p_actor_id);

  select c.name into v_name
  from public.companies c
  where c.id = p_company_id;

  if not found then
    raise exception 'company_not_found';
  end if;

  -- Exact and case-sensitive. Names are stored trimmed (company_create, update_company).
  if btrim(coalesce(p_confirm_name, '')) is distinct from btrim(v_name) then
    raise exception 'name_mismatch';
  end if;

  return array(
    select p.id
    from public.profiles p
    where p.company_id = p_company_id
  );
end;
$$;

-- Checks again, logs company_deleted while the company still exists, so the
-- entry keeps its name and code snapshot, then deletes. The database cascades to
-- profiles, orders and their rows. activity_logs.company_id becomes null.
create function public.company_delete(
  p_actor_id uuid,
  p_company_id uuid,
  p_confirm_name text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_name text;
  v_user_count integer;
  v_order_count integer;
begin
  perform private.assert_system_admin(p_actor_id);

  select c.name into v_name
  from public.companies c
  where c.id = p_company_id
  for update;

  if not found then
    raise exception 'company_not_found';
  end if;

  if btrim(coalesce(p_confirm_name, '')) is distinct from btrim(v_name) then
    raise exception 'name_mismatch';
  end if;

  select count(*) into v_user_count
  from public.profiles p
  where p.company_id = p_company_id;

  select count(*) into v_order_count
  from public.work_orders wo
  where wo.company_id = p_company_id;

  perform private.log_activity(
    'company_deleted',
    p_actor_id,
    p_company_id,
    null,
    jsonb_build_object('user_count', v_user_count, 'order_count', v_order_count)
  );

  delete from public.companies c
  where c.id = p_company_id;
end;
$$;

revoke all on function
  public.company_prepare_deletion(uuid, uuid, text),
  public.company_delete(uuid, uuid, text)
from public, anon, authenticated, service_role;

grant execute on function
  public.company_prepare_deletion(uuid, uuid, text),
  public.company_delete(uuid, uuid, text)
to service_role;
