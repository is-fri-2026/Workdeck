-- Workdeck: Buckets and storage.objects policies.
-- Source: docs/DB.md section 6.

-- ----------------------------------------------------------------------
-- 6.1 Buckets and paths
-- ----------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('order-photos', 'order-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('order-signatures', 'order-signatures', false, 1048576, array['image/png'])
on conflict (id) do nothing;

-- ----------------------------------------------------------------------
-- 6.3 Policies
-- ----------------------------------------------------------------------

create function private.storage_order_id(p_name text)
returns uuid
language sql immutable
set search_path = ''
as $$
  select (regexp_match(
    p_name,
    '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
    || '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/[^/]+$'
  ))[1]::uuid;
$$;

create function private.can_read_order_file(p_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.work_orders wo
    where wo.id = private.storage_order_id(p_name)
      and wo.company_id::text = split_part(p_name, '/', 1)
      and (
        wo.company_id = private.managed_company_id()
        or exists (
          select 1 from public.order_technicians ot
          where ot.work_order_id = wo.id
            and ot.technician_id = private.active_technician_id()
        )
      )
  );
$$;

create function private.can_write_order_file(p_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.work_orders wo
    join public.order_technicians ot on ot.work_order_id = wo.id
    where wo.id = private.storage_order_id(p_name)
      and wo.company_id::text = split_part(p_name, '/', 1)
      and ot.technician_id = private.active_technician_id()
      and private.field_edits_open(wo.status, wo.corrections_until)
  );
$$;

create function private.can_upload_order_photo(p_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.can_write_order_file(p_name)
    and (
      select count(*)
      from public.order_photos ph
      where ph.work_order_id = private.storage_order_id(p_name)
    ) < 3;
$$;

create function private.can_delete_order_file(p_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.can_write_order_file(p_name)
    and not exists (select 1 from public.order_photos ph where ph.storage_path = p_name)
    and not exists (select 1 from public.order_signatures s where s.storage_path = p_name);
$$;

revoke all on function
  private.storage_order_id(text),
  private.can_read_order_file(text),
  private.can_write_order_file(text),
  private.can_upload_order_photo(text),
  private.can_delete_order_file(text)
from public;

grant execute on function
  private.can_read_order_file(text),
  private.can_write_order_file(text),
  private.can_upload_order_photo(text),
  private.can_delete_order_file(text)
to authenticated;

create policy workdeck_order_files_select on storage.objects
for select to authenticated
using (
  bucket_id in ('order-photos', 'order-signatures')
  and private.can_read_order_file(name)
);

create policy workdeck_order_photos_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'order-photos'
  and private.can_upload_order_photo(name)
);

create policy workdeck_order_signatures_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'order-signatures'
  and private.can_write_order_file(name)
);

create policy workdeck_order_files_delete on storage.objects
for delete to authenticated
using (
  bucket_id in ('order-photos', 'order-signatures')
  and private.can_delete_order_file(name)
);
