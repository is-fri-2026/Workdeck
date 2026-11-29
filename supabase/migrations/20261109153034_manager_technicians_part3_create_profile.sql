create function public.account_create_profile(
  p_actor_id uuid, p_user_id uuid, p_role public.app_role, p_company_id uuid,
  p_full_name text, p_email text, p_phone text default null, p_specializations text[] default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare v_active integer; v_specs text[]; v_item text; v_seen text[];
begin
  if p_role = 'manager' then
    perform private.assert_system_admin(p_actor_id);
    perform 1 from public.companies c where c.id = p_company_id for update;
    if not found then raise exception 'company_not_found'; end if;
    select count(*) into v_active from public.profiles p where p.company_id = p_company_id and p.role = 'manager' and p.deactivated_at is null;
    if v_active >= 3 then raise exception 'manager_limit_reached'; end if;
    begin
      insert into public.profiles (id, company_id, role, full_name, email, phone, must_change_password)
      values (p_user_id, p_company_id, 'manager', btrim(p_full_name), lower(btrim(p_email)), private.normalize_phone(p_phone), true);
    exception when check_violation or not_null_violation or foreign_key_violation or unique_violation then raise exception 'invalid_input'; end;
  elsif p_role = 'technician' then
    perform private.assert_company_manager(p_actor_id, p_company_id);
    v_specs := '{}'; v_seen := '{}';
    if p_specializations is not null then
      foreach v_item in array p_specializations loop
        v_item := btrim(v_item);
        if v_item <> '' and not lower(v_item) = any(v_seen) then
          v_specs := array_append(v_specs, v_item); v_seen := array_append(v_seen, lower(v_item));
        end if;
      end loop;
    end if;
    if cardinality(v_specs) = 0 then raise exception 'invalid_input'; end if;
    begin
      insert into public.profiles (id, company_id, role, full_name, email, phone, specializations, must_change_password)
      values (p_user_id, p_company_id, 'technician', btrim(p_full_name), lower(btrim(p_email)), private.normalize_phone(p_phone), v_specs, true);
    exception when check_violation or not_null_violation or foreign_key_violation or unique_violation then raise exception 'invalid_input'; end;
  else
    raise exception 'not_authorized';
  end if;
  perform private.log_activity('user_created', p_actor_id, p_company_id, p_user_id);
end;
$$;

revoke all on function public.account_create_profile(uuid, uuid, public.app_role, uuid, text, text, text, text[]) from public, anon, authenticated, service_role;
grant execute on function public.account_create_profile(uuid, uuid, public.app_role, uuid, text, text, text, text[]) to service_role;
