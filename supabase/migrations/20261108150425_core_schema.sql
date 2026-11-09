-- Workdeck: Tables, view, indexes, identity helpers, grants, and RLS.
-- Source: docs/DB.md sections 3 and 4.

-- ----------------------------------------------------------------------
-- 3.1 Extensions and schemas
-- ----------------------------------------------------------------------

create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ----------------------------------------------------------------------
-- 3.2 Types
-- ----------------------------------------------------------------------

create type public.app_role as enum ('system_admin', 'manager', 'technician');

create type public.order_status as enum (
  'new', 'waiting', 'scheduled', 'in_progress', 'completed', 'cancelled'
);

create type public.order_priority as enum ('urgent', 'high', 'normal', 'low');

create type public.order_category as enum (
  'service', 'installation', 'breakdown', 'inspection', 'administration'
);

create type public.confirmation_state as enum ('pending', 'accepted', 'decline_requested');

create type public.work_state as enum ('not_started', 'working', 'on_break', 'finished');

create type public.decline_status as enum ('pending', 'approved', 'rejected');

create type public.geocode_status as enum ('pending', 'found', 'not_found');

create type public.availability_state as enum ('on_site', 'on_break', 'available');

create type public.notification_type as enum (
  'order_assigned',
  'order_edited',
  'order_cancelled',
  'decline_requested',
  'decline_approved',
  'decline_rejected'
);

-- ----------------------------------------------------------------------
-- 3.3 Companies and profiles
-- ----------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  next_order_number integer not null default 1 check (next_order_number > 0),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid references public.companies (id) on delete cascade,
  role public.app_role not null,
  full_name text not null check (length(btrim(full_name)) > 0),
  email text not null,
  must_change_password boolean not null default true,
  deactivated_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, id),
  constraint profiles_company_matches_role
    check ((role = 'system_admin') = (company_id is null))
);

-- ----------------------------------------------------------------------
-- 3.4 Work orders
-- ----------------------------------------------------------------------

create table public.work_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  order_number integer not null check (order_number > 0),
  order_code text generated always as (
    'WO-' || lpad(order_number::text, greatest(5, length(order_number::text)), '0')
  ) stored,

  job_title text not null check (length(btrim(job_title)) > 0),
  client_name text not null check (length(btrim(client_name)) > 0),
  client_address text not null check (length(btrim(client_address)) > 0),
  contact_number text not null check (length(btrim(contact_number)) > 0),
  description text,
  priority public.order_priority not null,
  category public.order_category not null,
  status public.order_status not null default 'new',

  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  estimated_minutes integer generated always as (
    (extract(epoch from (scheduled_end - scheduled_start)) / 60)::integer
  ) stored,

  latitude double precision,
  longitude double precision,
  geocode_status public.geocode_status not null default 'pending',
  geocoded_at timestamptz,

  started_at timestamptz,
  finished_at timestamptz,
  duration_seconds integer generated always as (
    extract(epoch from (finished_at - started_at))::integer
  ) stored,
  completed_at timestamptz,
  corrections_until timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid,

  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  unique (company_id, id),
  unique (company_id, order_number),
  foreign key (company_id, created_by)
    references public.profiles (company_id, id) deferrable initially deferred,
  foreign key (company_id, cancelled_by)
    references public.profiles (company_id, id) deferrable initially deferred,

  constraint work_orders_schedule_order check (scheduled_end > scheduled_start),
  constraint work_orders_coordinates check (
    (geocode_status = 'found') = (latitude is not null)
    and (latitude is null) = (longitude is null)
  ),
  constraint work_orders_clock_order check (finished_at >= started_at),
  constraint work_orders_started_when_active check (
    status not in ('in_progress', 'completed') or started_at is not null
  ),
  constraint work_orders_completed_fields check (
    (status = 'completed') = (completed_at is not null)
    and (completed_at is null) = (corrections_until is null)
    and (status <> 'completed' or finished_at is not null)
  ),
  constraint work_orders_cancelled_fields check (
    (status = 'cancelled') = (cancelled_at is not null)
    and (cancelled_at is null) = (cancelled_by is null)
  )
);

-- ----------------------------------------------------------------------
-- 3.5 Technicians on an order
-- ----------------------------------------------------------------------

create table public.order_technicians (
  work_order_id uuid not null,
  technician_id uuid not null,
  company_id uuid not null,

  confirmation public.confirmation_state not null default 'pending',
  confirmed_at timestamptz,

  work_state public.work_state not null default 'not_started',
  started_at timestamptz,
  started_by uuid,
  finished_at timestamptz,
  finished_by uuid,
  work_seconds integer check (work_seconds >= 0),

  comment text,
  comment_updated_at timestamptz,
  assigned_at timestamptz not null default now(),

  primary key (work_order_id, technician_id),
  foreign key (company_id, work_order_id)
    references public.work_orders (company_id, id) on delete cascade,
  foreign key (company_id, technician_id)
    references public.profiles (company_id, id) on delete cascade,
  foreign key (company_id, started_by)
    references public.profiles (company_id, id) deferrable initially deferred,
  foreign key (company_id, finished_by)
    references public.profiles (company_id, id) deferrable initially deferred,

  constraint order_technicians_work_fields check (
    case work_state
      when 'not_started' then
        started_at is null and started_by is null
        and finished_at is null and finished_by is null and work_seconds is null
      when 'finished' then
        started_at is not null and started_by is not null
        and finished_at is not null and finished_by is not null and work_seconds is not null
      else
        started_at is not null and started_by is not null
        and finished_at is null and finished_by is null and work_seconds is null
    end
  ),
  constraint order_technicians_clock_order check (finished_at >= started_at)
);

-- ----------------------------------------------------------------------
-- 3.6 Shared field data
-- ----------------------------------------------------------------------

create table public.order_checklist_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  work_order_id uuid not null,
  position integer not null,
  label text not null check (length(btrim(label)) > 0),
  done_at timestamptz,
  done_by uuid,
  created_at timestamptz not null default now(),
  foreign key (company_id, work_order_id)
    references public.work_orders (company_id, id) on delete cascade,
  foreign key (company_id, done_by)
    references public.profiles (company_id, id) deferrable initially deferred,
  constraint order_checklist_items_done_fields check ((done_at is null) = (done_by is null))
);

create table public.order_photos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  work_order_id uuid not null,
  slot smallint not null check (slot between 1 and 3),
  storage_path text not null unique,
  uploaded_by uuid not null,
  created_at timestamptz not null default now(),
  unique (work_order_id, slot),
  foreign key (company_id, work_order_id)
    references public.work_orders (company_id, id) on delete cascade,
  foreign key (company_id, uploaded_by)
    references public.profiles (company_id, id) deferrable initially deferred
);

create table public.order_signatures (
  work_order_id uuid primary key,
  company_id uuid not null,
  storage_path text unique,
  signer_name text,
  no_signature_reason text,
  recorded_by uuid not null,
  recorded_at timestamptz not null default now(),
  foreign key (company_id, work_order_id)
    references public.work_orders (company_id, id) on delete cascade,
  foreign key (company_id, recorded_by)
    references public.profiles (company_id, id) deferrable initially deferred,
  constraint order_signatures_signature_or_reason check (
    (
      storage_path is not null
      and signer_name is not null
      and length(btrim(signer_name)) > 0
      and no_signature_reason is null
    )
    or (
      storage_path is null
      and signer_name is null
      and no_signature_reason is not null
      and length(btrim(no_signature_reason)) > 0
    )
  )
);

-- ----------------------------------------------------------------------
-- 3.7 Decline requests and breaks
-- ----------------------------------------------------------------------

create table public.order_decline_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  work_order_id uuid not null,
  technician_id uuid not null,
  reason text not null check (length(btrim(reason)) > 0),
  status public.decline_status not null default 'pending',
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (company_id, work_order_id)
    references public.work_orders (company_id, id) on delete cascade,
  foreign key (company_id, technician_id)
    references public.profiles (company_id, id) on delete cascade,
  foreign key (company_id, decided_by)
    references public.profiles (company_id, id) deferrable initially deferred,
  constraint order_decline_requests_decision_fields check (
    (status = 'pending') = (decided_at is null)
    and (decided_at is null) = (decided_by is null)
  )
);

create table public.technician_breaks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  technician_id uuid not null,
  work_order_id uuid,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  foreign key (company_id, technician_id)
    references public.profiles (company_id, id) on delete cascade,
  foreign key (company_id, work_order_id)
    references public.work_orders (company_id, id) on delete cascade,
  constraint technician_breaks_time_order check (ended_at >= started_at)
);

-- ----------------------------------------------------------------------
-- 3.8 Notifications and push tokens
-- ----------------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  recipient_id uuid not null,
  work_order_id uuid not null,
  type public.notification_type not null,
  title text not null,
  body text not null,
  read_at timestamptz,
  push_sent_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (company_id, recipient_id)
    references public.profiles (company_id, id) on delete cascade,
  foreign key (company_id, work_order_id)
    references public.work_orders (company_id, id) on delete cascade
);

create table public.push_tokens (
  expo_push_token text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------
-- 3.9 Indexes
-- ----------------------------------------------------------------------

create unique index order_technicians_one_running_clock
  on public.order_technicians (technician_id)
  where work_state in ('working', 'on_break');

create unique index technician_breaks_one_open_break
  on public.technician_breaks (technician_id)
  where ended_at is null;

create unique index order_decline_requests_one_pending
  on public.order_decline_requests (work_order_id, technician_id)
  where status = 'pending';

create index profiles_company_role_idx on public.profiles (company_id, role);

create index work_orders_company_status_idx on public.work_orders (company_id, status);
create index work_orders_company_start_idx on public.work_orders (company_id, scheduled_start);
create index work_orders_company_finished_idx on public.work_orders (company_id, finished_at);
create index work_orders_company_created_by_idx on public.work_orders (company_id, created_by);
create index work_orders_company_cancelled_by_idx on public.work_orders (company_id, cancelled_by);

create index order_technicians_technician_idx on public.order_technicians (technician_id, finished_at);
create index order_technicians_company_order_idx on public.order_technicians (company_id, work_order_id);
create index order_technicians_company_technician_idx on public.order_technicians (company_id, technician_id);
create index order_technicians_company_started_by_idx on public.order_technicians (company_id, started_by);
create index order_technicians_company_finished_by_idx on public.order_technicians (company_id, finished_by);

create index order_checklist_items_order_idx on public.order_checklist_items (work_order_id, position);
create index order_checklist_items_company_order_idx on public.order_checklist_items (company_id, work_order_id);
create index order_checklist_items_company_done_by_idx on public.order_checklist_items (company_id, done_by);

create index order_photos_company_order_idx on public.order_photos (company_id, work_order_id);
create index order_photos_company_uploaded_by_idx on public.order_photos (company_id, uploaded_by);

create index order_signatures_company_order_idx on public.order_signatures (company_id, work_order_id);
create index order_signatures_company_recorded_by_idx on public.order_signatures (company_id, recorded_by);

create index order_decline_requests_company_status_idx on public.order_decline_requests (company_id, status);
create index order_decline_requests_company_order_idx on public.order_decline_requests (company_id, work_order_id);
create index order_decline_requests_company_technician_idx on public.order_decline_requests (company_id, technician_id);
create index order_decline_requests_technician_idx on public.order_decline_requests (technician_id);
create index order_decline_requests_company_decided_by_idx on public.order_decline_requests (company_id, decided_by);

create index technician_breaks_company_started_idx on public.technician_breaks (company_id, started_at);
create index technician_breaks_company_technician_idx on public.technician_breaks (company_id, technician_id);
create index technician_breaks_company_order_idx on public.technician_breaks (company_id, work_order_id);
create index technician_breaks_technician_started_idx on public.technician_breaks (technician_id, started_at);

create index notifications_recipient_created_idx on public.notifications (recipient_id, created_at desc);
create index notifications_company_recipient_idx on public.notifications (company_id, recipient_id);
create index notifications_company_order_idx on public.notifications (company_id, work_order_id);

create index push_tokens_user_idx on public.push_tokens (user_id);

-- ----------------------------------------------------------------------
-- 3.10 Availability view
-- ----------------------------------------------------------------------

create view public.technician_availability
with (security_invoker = true)
as
select
  p.id as technician_id,
  p.company_id,
  p.full_name,
  case
    when exists (
      select 1 from public.technician_breaks b
      where b.technician_id = p.id and b.ended_at is null
    ) then 'on_break'::public.availability_state
    when exists (
      select 1 from public.order_technicians ot
      where ot.technician_id = p.id and ot.work_state = 'working'
    ) then 'on_site'::public.availability_state
    else 'available'::public.availability_state
  end as availability
from public.profiles p
where p.role = 'technician' and p.deactivated_at is null;

-- ----------------------------------------------------------------------
-- 4.2 Identity helpers
-- ----------------------------------------------------------------------

create function private.active_user_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select p.id
  from public.profiles p
  where p.id = (select auth.uid())
    and p.deactivated_at is null
    and not p.must_change_password;
$$;

create function private.is_system_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'system_admin'
      and p.deactivated_at is null
      and not p.must_change_password
  );
$$;

create function private.member_company_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select p.company_id
  from public.profiles p
  where p.id = (select auth.uid())
    and p.deactivated_at is null
    and not p.must_change_password;
$$;

create function private.managed_company_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select p.company_id
  from public.profiles p
  where p.id = (select auth.uid())
    and p.role = 'manager'
    and p.deactivated_at is null
    and not p.must_change_password;
$$;

create function private.active_technician_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select p.id
  from public.profiles p
  where p.id = (select auth.uid())
    and p.role = 'technician'
    and p.deactivated_at is null
    and not p.must_change_password;
$$;

revoke all on function
  private.active_user_id(),
  private.is_system_admin(),
  private.member_company_id(),
  private.managed_company_id(),
  private.active_technician_id()
from public;

grant execute on function
  private.active_user_id(),
  private.is_system_admin(),
  private.member_company_id(),
  private.managed_company_id(),
  private.active_technician_id()
to authenticated, service_role;

-- ----------------------------------------------------------------------
-- 4.3 Grants
-- ----------------------------------------------------------------------

revoke all on table
  public.companies,
  public.profiles,
  public.work_orders,
  public.order_technicians,
  public.order_checklist_items,
  public.order_photos,
  public.order_signatures,
  public.order_decline_requests,
  public.technician_breaks,
  public.notifications,
  public.push_tokens,
  public.technician_availability
from anon, authenticated, service_role;

grant select on table
  public.companies,
  public.profiles,
  public.work_orders,
  public.order_technicians,
  public.order_checklist_items,
  public.order_photos,
  public.order_signatures,
  public.order_decline_requests,
  public.technician_breaks,
  public.notifications,
  public.push_tokens,
  public.technician_availability
to authenticated;

grant select, insert, update, delete on table
  public.companies,
  public.profiles,
  public.work_orders,
  public.order_technicians,
  public.order_checklist_items,
  public.order_photos,
  public.order_signatures,
  public.order_decline_requests,
  public.technician_breaks,
  public.notifications,
  public.push_tokens
to service_role;

grant select on table public.technician_availability to service_role;

-- ----------------------------------------------------------------------
-- 4.4 Row Level Security
-- ----------------------------------------------------------------------

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.work_orders enable row level security;
alter table public.order_technicians enable row level security;
alter table public.order_checklist_items enable row level security;
alter table public.order_photos enable row level security;
alter table public.order_signatures enable row level security;
alter table public.order_decline_requests enable row level security;
alter table public.technician_breaks enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;

create policy companies_select on public.companies
for select to authenticated
using (
  (select private.is_system_admin())
  or id = (select private.member_company_id())
);

create policy profiles_select on public.profiles
for select to authenticated
using (
  id = (select auth.uid())
  or company_id = (select private.managed_company_id())
  or ((select private.is_system_admin()) and role <> 'technician')
);

create policy order_technicians_select on public.order_technicians
for select to authenticated
using (
  company_id = (select private.managed_company_id())
  or technician_id = (select private.active_technician_id())
);

create policy work_orders_select on public.work_orders
for select to authenticated
using (
  company_id = (select private.managed_company_id())
  or exists (
    select 1 from public.order_technicians ot
    where ot.work_order_id = work_orders.id
      and ot.technician_id = (select private.active_technician_id())
  )
);

create policy order_checklist_items_select on public.order_checklist_items
for select to authenticated
using (
  company_id = (select private.managed_company_id())
  or exists (
    select 1 from public.order_technicians ot
    where ot.work_order_id = order_checklist_items.work_order_id
      and ot.technician_id = (select private.active_technician_id())
  )
);

create policy order_photos_select on public.order_photos
for select to authenticated
using (
  company_id = (select private.managed_company_id())
  or exists (
    select 1 from public.order_technicians ot
    where ot.work_order_id = order_photos.work_order_id
      and ot.technician_id = (select private.active_technician_id())
  )
);

create policy order_signatures_select on public.order_signatures
for select to authenticated
using (
  company_id = (select private.managed_company_id())
  or exists (
    select 1 from public.order_technicians ot
    where ot.work_order_id = order_signatures.work_order_id
      and ot.technician_id = (select private.active_technician_id())
  )
);

create policy order_decline_requests_select on public.order_decline_requests
for select to authenticated
using (
  company_id = (select private.managed_company_id())
  or technician_id = (select private.active_technician_id())
);

create policy technician_breaks_select on public.technician_breaks
for select to authenticated
using (
  company_id = (select private.managed_company_id())
  or technician_id = (select private.active_technician_id())
);

create policy notifications_select on public.notifications
for select to authenticated
using (recipient_id = (select private.active_user_id()));

create policy push_tokens_select on public.push_tokens
for select to authenticated
using (user_id = (select private.active_user_id()));
