# Workdeck: Database Schema

| | |
| --- | --- |
| **Status** | Ready for the first migration |
| **Date** | 2026-11-07 |
| **Based on** | `docs/PRD.md` dated 2026-11-07 |
| **Platform** | Supabase with PostgreSQL 17 |
| **Supabase docs checked** | 2026-11-07 |

This document defines the Workdeck data model. Sections 3 to 7 hold the SQL for the migrations, in the order they must run. Section 8 defines the database functions as contracts, and their bodies are written in the migrations.

## 1. Design rules

1. **Every company row carries `company_id`.** Composite foreign keys make it impossible to link rows from two companies, even with a bug in a function. The one exception is the platform table `activity_logs` (section 3.11), which records events across companies for the system administrator and keeps name snapshots instead.
2. **Clients read through RLS and never write to tables.** The `authenticated` role has `SELECT` only. All writes go through database functions or Edge Functions, so the rules in PRD section 6.4 live in one place.
3. **Permissions come from `profiles`, not from JWT claims.** A deactivated user or a user with a temporary password loses data access on their next request, not when their token expires.
4. **`work_orders.status` is stored, and only `private.refresh_order_status` changes it,** apart from cancellation.
5. **All times are `timestamptz`.** Reporting boundaries use `Europe/Ljubljana` with weeks starting on Monday (A-17).

```mermaid
erDiagram
  companies ||--o{ profiles : employs
  companies ||--o{ work_orders : owns
  work_orders ||--o{ order_technicians : "assigned to"
  profiles ||--o{ order_technicians : "works as"
  work_orders ||--o{ order_checklist_items : has
  work_orders ||--o{ order_photos : "has up to 3"
  work_orders ||--o| order_signatures : "has one"
  work_orders ||--o{ order_decline_requests : receives
  profiles ||--o{ order_decline_requests : sends
  profiles ||--o{ technician_breaks : takes
  work_orders |o--o{ technician_breaks : "paused by"
  profiles ||--o{ notifications : receives
  work_orders ||--o{ notifications : about
  profiles ||--o{ push_tokens : registers
```

## 2. Supabase platform requirements

| Current Supabase behavior | What this schema does |
| --- | --- |
| Since 2026-10-30, new `public` tables get no automatic Data API grants on any project ([announcement](https://github.com/orgs/supabase/discussions/45329)). | Grants every table and view explicitly, including to `service_role`. It also revokes first, so the result does not depend on project defaults. |
| New functions in `public` still get `EXECUTE` by default ([securing your API](https://supabase.com/docs/guides/api/securing-your-api)). | Revokes `EXECUTE` per function, then grants only the role that needs it. |
| `security definer` functions must not sit in an exposed schema, and need `search_path = ''` ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)). Advisor lints 0028 and 0029 flag them ([advisors](https://supabase.com/docs/guides/database/database-advisors)). | Keeps definer code in `private`. `public` holds thin `security invoker` wrappers (section 8.1). |
| RLS performance needs `(select fn())` wrapping, a `to` clause, and indexes on policy columns ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)). | All policies follow this. Row-dependent checks, such as file paths, are not wrapped. |
| Views bypass RLS unless they use `security_invoker` ([RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)). | The one view uses `security_invoker = true`. |
| You cannot create objects in `auth`, `storage`, or `realtime`, but policies and triggers on `auth.users`, `storage.objects`, and `realtime.messages` are allowed ([2025 change](https://supabase.com/changelog/34270-restricting-access-on-auth-storage-and-realtime-schemas-on-april-21-2025), [2026 Realtime lock](https://supabase.com/changelog/realtime-schema-locked-down-against-modification)). | Trigger functions live in `private`. Migrations never run `alter table` on managed tables. |
| Broadcast is recommended over Postgres Changes ([subscribing to database changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)). Private channels are authorized by policies on `realtime.messages`, and results are cached for the connection ([authorization](https://supabase.com/docs/guides/realtime/authorization)). | Triggers call `realtime.send` on private topics. |
| Files must be deleted through the Storage API, not SQL ([delete objects](https://supabase.com/docs/guides/storage/management/delete-objects)). | Functions return file paths, and the client or Edge Function removes the files. |
| `anon` and `service_role` keys are being retired by the end of 2026 ([API keys](https://supabase.com/docs/guides/api/api-keys)). | Apps use `sb_publishable_...` and servers use `sb_secret_...`. Postgres role names do not change. |
| Secret keys are not JWTs, so `pg_net` calls send them in the `apikey` header ([key migration](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys), [scheduling functions](https://supabase.com/docs/guides/functions/schedule-functions)). | The push trigger reads the key from Vault and sends `apikey`. |
| An `app_metadata` value set in `admin.createUser` is written after the row is inserted, so an insert trigger may not see it ([auth issue 1280](https://www.github.com/supabase/auth/issues/1280)). | No insert trigger creates profiles. The Edge Function creates the profile in a separate step. |
| `pg_graphql` is opt-in, and the version clause on `create extension` is ignored ([changelog](https://supabase.com/changelog)). | Does not enable GraphQL or pin extension versions. |
| CLI v3 targets the local stack by default and asks for confirmation before it changes a hosted project ([CLI v3](https://supabase.com/changelog/supabase-cli-v3)). | Update any deployment script before upgrading from v2. |

## 3. Tables

### 3.1 Extensions and schemas

`private` must never be added to the exposed schemas in the Data API settings.

```sql
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;
```

### 3.2 Types

The UI maps these values to the labels in `docs/design.md`. The Break calendar category is not an order category, because it comes from `technician_breaks` (A-10). There is no Absent availability (A-11).

```sql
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
  'decline_rejected',
  'order_completed'
);
```

### 3.3 Companies and profiles

`next_order_number` produces the per-company order sequence (A-15). `profiles.email` mirrors `auth.users.email`, because clients cannot read the `auth` schema. The system administrator is the only role without a company.

```sql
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
```

The administrator dashboard (migration `20261108191643_admin_companies_and_activity`) adds the company details from A-24 to A-26 and a manager phone. `company_code` follows the `order_code` pattern. Working days are ISO weekdays, 1 = Monday, for information only. Only the administrator's edits move `updated_at`, not the order counter. Company names can repeat.

```sql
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
  add constraint companies_phone_format check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  add constraint companies_email_format check (
    length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+$'
  ),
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
```

### 3.4 Work orders

- `order_code` is the readable ID, such as `WO-00042`.
- `started_at` and `finished_at` are the order clock: the first start and the last finish by anyone (PRD section 8).
- `completed_at` can be later than `finished_at`, when the signature arrives after the last finish.
- `corrections_until` is `completed_at` plus 1 hour and does not move after that.
- `estimated_minutes` is generated, because `timestamptz + interval` is not immutable and cannot define a generated `scheduled_end`.

```sql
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
```

### 3.5 Technicians on an order

One row holds the two separate states from PRD section 6.3, plus each technician's comment and time.

- **Who entered the time:** `started_by` and `finished_by` hold the person who pressed the button or entered the time. A value different from `technician_id` means a manager entered it (A-13).
- **Work time:** `work_seconds` is saved at finish, so statistics do not need to recalculate breaks.
- **Removal:** an approved decline deletes this row. `order_decline_requests` keeps the history.

```sql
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
```

### 3.6 Shared field data

- **Checklist:** `done_at` and `done_by` record each tick. The checklist never blocks finishing (TEC-9).
- **Photos:** `slot` enforces the limit of 3 per order at the database level, even when two technicians upload at once (AC-11). Removing a photo frees its slot.
- **Signature:** one row per order holds either a signature with a signer name, or a reason. The row can be replaced but is never deleted, so a `Completed` order always keeps one of them.

```sql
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
```

### 3.7 Decline requests and breaks

`technician_breaks.work_order_id` records the order that was running when the break started, and is `null` for a break with no order running (TEC-8). Personal work time is calculated from time overlap, so a break always reduces the clock it overlaps.

```sql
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
```

### 3.8 Notifications and push tokens

`title` and `body` are stored in English when the notification is created, so the list and the push message always match. A push token moves to the new user when someone else signs in on the same device.

```sql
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
```

### 3.9 Indexes

The first three indexes enforce rules: one running clock per technician (A-5), one open break per technician, and one pending decline request per technician on an order. The others support RLS filters, foreign keys, and common list queries.

```sql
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
```

### 3.10 Availability view

Availability is derived, never stored (A-11).

```sql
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
```

### 3.11 Activity log

A platform table, read only by the system administrator (A-28). Entries are written by the database functions in the same transaction as the change, through `private.log_activity`, which fills in the name snapshots. A failed action therefore writes no entry, and apps never write one. Foreign keys use `on delete set null`, so entries stay readable after a company or person is deleted. `clock_timestamp()` keeps entries from one transaction in order. The actions are role-neutral, so the manager task logs technician events without changing the type.

```sql
create type public.activity_action as enum (
  'company_created', 'company_updated', 'user_created', 'user_deactivated',
  'password_reset', 'password_changed', 'signed_in'
);
-- Added by the company_deletion_part1_enum migration (ADM-5), so it sorts last:
alter type public.activity_action add value 'company_deleted';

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

revoke all on table public.activity_logs from anon, authenticated, service_role;
grant select on table public.activity_logs to authenticated;
grant select, insert on table public.activity_logs to service_role;

alter table public.activity_logs enable row level security;

create policy activity_logs_select on public.activity_logs
for select to authenticated
using ((select private.is_system_admin()));
```

`service_role` has no `delete` on this table, so the log is append-only for the Edge Functions too.

## 4. Access control

### 4.1 Who can read what

| Data | System administrator | Manager | Technician |
| --- | --- | --- | --- |
| `companies` | All | Own company | Own company |
| `profiles` | Administrators and managers | Own company | Own row |
| `work_orders`, checklist, photos, signature | None | Own company | Assigned orders |
| `order_technicians` | None | Own company | Own row |
| Colleague names | None | Through `profiles` | `get_order_team` |
| Decline requests, breaks | None | Own company | Own rows |
| Notifications, push tokens | Own rows | Own rows | Own rows |
| `activity_logs` | All | None | None |

A technician cannot read a colleague's comment or work time, because RLS only returns their own `order_technicians` row. `get_order_team` returns names only (TEC-18).

### 4.2 Identity helpers

Each helper returns `null` or `false` for a deactivated user and for a user who still has a temporary password. This blocks all data access except their own profile row, so the temporary password rule holds for direct API calls too (AC-3).

```sql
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
```

### 4.3 Grants

`anon` gets nothing. `service_role` is used only by Edge Functions and the setup script.

```sql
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
```

### 4.4 Row Level Security

Each table has one `SELECT` policy, because several permissive policies for the same action trigger an advisor warning. There are no write policies, because clients have no write grants.

`activity_logs` gets its RLS, grants, and policy in its own section (3.11): `select` for `authenticated`, `select` and `insert` for `service_role`, and one policy, `activity_logs_select`, that allows `(select private.is_system_admin())`.

`order_technicians` policies never read `work_orders`, which avoids recursive policies. A policy that reads `order_technicians` sees only the caller's own row, and that is the row it is looking for.

```sql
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
```

## 5. Domain helpers and triggers

### 5.1 Internal rule helpers

These functions run inside the definer functions from section 8, so only the owner needs `EXECUTE`. `private.app_timezone` is the exception, because the `security invoker` statistics functions also call it.

`refresh_order_status` is the single implementation of the rules in PRD section 6.4:

- Before any work exists, the status follows from the technicians.
- The first start, measured or entered by a manager, moves the order to `in_progress` (A-13).
- The order clock is recalculated from the technician rows, because a manager can enter a start time earlier than the current first start.
- The order becomes `completed` when everyone has finished and a signature or reason exists.

```sql
create function private.app_timezone()
returns text
language sql immutable
set search_path = ''
as $$
  select 'Europe/Ljubljana'::text;
$$;

create function private.field_edits_open(
  p_status public.order_status,
  p_corrections_until timestamptz
)
returns boolean
language sql stable
set search_path = ''
as $$
  select p_status = 'in_progress'
    or (p_status = 'completed' and now() <= p_corrections_until);
$$;

create function private.personal_work_seconds(
  p_technician_id uuid,
  p_started_at timestamptz,
  p_finished_at timestamptz
)
returns integer
language sql stable
set search_path = ''
as $$
  select greatest(
    0,
    extract(epoch from (p_finished_at - p_started_at))::integer
      - coalesce(
          sum(
            extract(epoch from (
              least(coalesce(b.ended_at, p_finished_at), p_finished_at)
              - greatest(b.started_at, p_started_at)
            ))
          )::integer,
          0
        )
  )
  from public.technician_breaks b
  where b.technician_id = p_technician_id
    and b.started_at < p_finished_at
    and coalesce(b.ended_at, p_finished_at) > p_started_at;
$$;

create function private.refresh_order_status(p_order_id uuid)
returns public.order_status
language plpgsql
set search_path = ''
as $$
declare
  v_status public.order_status;
  v_total integer;
  v_accepted integer;
  v_finished integer;
  v_first_start timestamptz;
  v_last_finish timestamptz;
  v_all_finished boolean;
  v_complete boolean;
begin
  select wo.status into v_status
  from public.work_orders wo
  where wo.id = p_order_id
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;

  if v_status in ('completed', 'cancelled') then
    return v_status;
  end if;

  select
    count(*),
    count(*) filter (where ot.confirmation = 'accepted'),
    count(*) filter (where ot.work_state = 'finished'),
    min(ot.started_at),
    max(ot.finished_at)
  into v_total, v_accepted, v_finished, v_first_start, v_last_finish
  from public.order_technicians ot
  where ot.work_order_id = p_order_id;

  if v_first_start is null then
    v_status := case
      when v_total = 0 then 'new'::public.order_status
      when v_accepted = v_total then 'scheduled'::public.order_status
      else 'waiting'::public.order_status
    end;

    update public.work_orders wo
    set status = v_status
    where wo.id = p_order_id and wo.status is distinct from v_status;

    return v_status;
  end if;

  v_all_finished := v_finished = v_total;
  v_complete := v_all_finished and exists (
    select 1 from public.order_signatures s where s.work_order_id = p_order_id
  );
  v_status := case
    when v_complete then 'completed'::public.order_status
    else 'in_progress'::public.order_status
  end;

  update public.work_orders wo
  set
    status = v_status,
    started_at = v_first_start,
    finished_at = case when v_all_finished then v_last_finish end,
    completed_at = case when v_complete then now() end,
    corrections_until = case when v_complete then now() + interval '1 hour' end
  where wo.id = p_order_id;

  return v_status;
end;
$$;

create function private.notify(
  p_recipient_ids uuid[],
  p_order_id uuid,
  p_type public.notification_type,
  p_title text,
  p_body text
)
returns void
language sql
set search_path = ''
as $$
  insert into public.notifications (company_id, recipient_id, work_order_id, type, title, body)
  select wo.company_id, recipient.id, wo.id, p_type, p_title, p_body
  from public.work_orders wo
  cross join unnest(p_recipient_ids) as recipient (id)
  where wo.id = p_order_id;
$$;

revoke all on function
  private.app_timezone(),
  private.field_edits_open(public.order_status, timestamptz),
  private.personal_work_seconds(uuid, timestamptz, timestamptz),
  private.refresh_order_status(uuid),
  private.notify(uuid[], uuid, public.notification_type, text, text)
from public;

grant execute on function private.app_timezone() to authenticated, service_role;
```

`notify_order_completed` sends "Work order completed" to the company's active managers (A-85). The technician writes in section 8.3 call it on the change from `in_progress` to `completed`, so it is sent once per order. It builds the body with `private.order_notification_body`, the same `WO-00042 · <job title> · 14 Dec, 09:00` format as the other order notifications. Added in the `notifications_order_completed_part2_functions` migration (task 014).

```sql
create function private.notify_order_completed(p_order_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_order public.work_orders;
  v_managers uuid[];
begin
  select * into v_order
  from public.work_orders wo
  where wo.id = p_order_id;

  if not found then
    return;
  end if;

  select coalesce(array_agg(p.id), '{}')
  into v_managers
  from public.profiles p
  where p.company_id = v_order.company_id
    and p.role = 'manager'
    and p.deactivated_at is null;

  if cardinality(v_managers) > 0 then
    perform private.notify(
      v_managers,
      p_order_id,
      'order_completed',
      'Work order completed',
      private.order_notification_body(v_order.order_code, v_order.job_title, v_order.scheduled_start)
    );
  end if;
end;
$$;

revoke all on function private.notify_order_completed(uuid) from public;
```

### 5.2 Table triggers

```sql
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger work_orders_set_updated_at
before update on public.work_orders
for each row execute function private.set_updated_at();

create function private.reset_order_geocode()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.latitude := null;
  new.longitude := null;
  new.geocode_status := 'pending';
  new.geocoded_at := null;
  return new;
end;
$$;

create trigger work_orders_reset_geocode
before update of client_address on public.work_orders
for each row
when (old.client_address is distinct from new.client_address)
execute function private.reset_order_geocode();
```

### 5.3 Auth triggers

This trigger keeps `profiles.email` in step with Auth and clears the temporary password flag when the password changes. Because an administrator's reset also changes the password, the `reset-password` Edge Function must set the flag again after the reset (section 9).

```sql
create function private.sync_profile_from_auth()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.profiles p
  set
    email = coalesce(new.email, p.email),
    must_change_password = case
      when new.encrypted_password is distinct from old.encrypted_password then false
      else p.must_change_password
    end
  where p.id = new.id;

  return null;
end;
$$;

revoke all on function
  private.set_updated_at(),
  private.reset_order_geocode(),
  private.sync_profile_from_auth()
from public;

create trigger on_auth_user_synced
after update on auth.users
for each row
when (
  old.email is distinct from new.email
  or old.encrypted_password is distinct from new.encrypted_password
)
execute function private.sync_profile_from_auth();
```

The next trigger logs manager sign-ins (A-28). Auth writes `last_sign_in_at` on sign-in and not on a token refresh (checked on 2026-11-08), so no client can fake or skip the entry. A logging failure only raises a warning, so it never blocks a sign-in.

```sql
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
```

## 6. Storage

### 6.1 Buckets and paths

Both buckets are private. Clients read files through signed URLs.

| Bucket | Path | Limit |
| --- | --- | --- |
| `order-photos` | `{company_id}/{work_order_id}/{uuid}.{ext}` | 10 MB; JPEG, PNG, WebP |
| `order-signatures` | `{company_id}/{work_order_id}/{uuid}.png` | 1 MB; PNG |

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('order-photos', 'order-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('order-signatures', 'order-signatures', false, 1048576, array['image/png'])
on conflict (id) do nothing;
```

### 6.2 Upload and removal flows

Upload to Storage first, then record the file with a function. The Storage policy rejects a fourth photo in the normal case. If two technicians upload at once, the unique `slot` rejects the loser in `add_order_photo`, and the client removes that file.

| Action | Steps |
| --- | --- |
| Add a photo | Upload with `upsert: false`, then call `add_order_photo`. |
| Remove a photo | Call `remove_order_photo`, which returns the path, then call Storage `remove`. |
| Replace a signature | Upload the new file, call `record_signature` or `record_no_signature`, then remove the returned old path. |

Files are write-once, because there is no `UPDATE` policy. A file can only be deleted after no row references it. If a client stops between the two steps, the leftover file has no effect on the order and is removed when the company is deleted.

### 6.3 Policies

Do not run `alter table` on `storage.objects`, because RLS is already enabled there.

```sql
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
```

## 7. Realtime and push

### 7.1 Topics

Clients subscribe with `config: { private: true }`. Payloads carry IDs, and the client refetches through RLS. The one exception is a user's own notification.

| Topic | Event | Who can join | Used for |
| --- | --- | --- | --- |
| `user:{user_id}:notifications` | `notification_created` | That user | Notification center and in-app list |
| `company:{company_id}:orders` | `order_changed` | Managers of that company | Live dashboard, order list, and calendar |

Clients have no `INSERT` policy on `realtime.messages`, so they can receive but not send. `realtime.send` logs a warning rather than raising an error when a broadcast fails, so a broadcast problem never rolls back a work order change.

### 7.2 Broadcast and push triggers

`pg_net` sends the request only after the transaction commits, so a rolled-back change sends no push. Any failure here is logged and does not block the order change.

```sql
create function private.broadcast_order_change()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  perform realtime.send(
    payload => jsonb_build_object(
      'table', tg_table_name,
      'operation', tg_op,
      'order_id', case
        when tg_table_name = 'work_orders' then v_row ->> 'id'
        else v_row ->> 'work_order_id'
      end,
      'technician_id', v_row ->> 'technician_id'
    ),
    event => 'order_changed',
    topic => 'company:' || (v_row ->> 'company_id') || ':orders',
    private => true
  );
  return null;
end;
$$;

create trigger work_orders_broadcast
after insert or update on public.work_orders
for each row execute function private.broadcast_order_change();

create trigger order_technicians_broadcast
after insert or update or delete on public.order_technicians
for each row execute function private.broadcast_order_change();

create trigger technician_breaks_broadcast
after insert or update on public.technician_breaks
for each row execute function private.broadcast_order_change();

create function private.dispatch_notification()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_project_url text;
  v_secret_key text;
begin
  perform realtime.send(
    payload => jsonb_build_object(
      'id', new.id,
      'type', new.type,
      'work_order_id', new.work_order_id,
      'title', new.title,
      'body', new.body,
      'created_at', new.created_at
    ),
    event => 'notification_created',
    topic => 'user:' || new.recipient_id::text || ':notifications',
    private => true
  );

  if exists (select 1 from public.push_tokens t where t.user_id = new.recipient_id) then
    select s.decrypted_secret into strict v_project_url
    from vault.decrypted_secrets s where s.name = 'project_url';

    select s.decrypted_secret into strict v_secret_key
    from vault.decrypted_secrets s where s.name = 'secret_key';

    perform net.http_post(
      url := v_project_url || '/functions/v1/send-push',
      body := jsonb_build_object('notification_id', new.id),
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', v_secret_key
      )
    );
  end if;

  return null;
exception
  when others then
    raise warning 'dispatch_notification failed for %: %', new.id, sqlerrm;
    return null;
end;
$$;

create trigger notifications_dispatch
after insert on public.notifications
for each row execute function private.dispatch_notification();

revoke all on function
  private.broadcast_order_change(),
  private.dispatch_notification()
from public;
```

### 7.3 Channel authorization

Do not run `alter table` on `realtime.messages`. Authorization is cached for the connection and rechecked when the client sends a new JWT, so a deactivated user's open channel stays connected until the token expires. Database access stops immediately.

```sql
create policy workdeck_realtime_receive on realtime.messages
for select to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and (
    (select realtime.topic())
      = 'user:' || (select private.active_user_id())::text || ':notifications'
    or (select realtime.topic())
      = 'company:' || (select private.managed_company_id())::text || ':orders'
  )
);
```

### 7.4 Vault secrets

Run this once per project in the SQL editor. Never put it in a migration, because the migrations are committed to Git.

```sql manual
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
select vault.create_secret('<sb_secret_...>', 'secret_key');
```

## 8. Function contracts

### 8.1 Conventions

Every client-callable write has two layers:

- `private.<name>` is `security definer` and holds the rules.
- `public.<name>` is a one-line `security invoker` wrapper, so PostgREST can reach it.

Each definer function follows these steps:

1. Take identity from `private.managed_company_id()` or `private.active_technician_id()`, never from a parameter.
2. Lock the order with `select ... for update`.
3. Check the status and technician state, and raise a stable error code if a rule fails.
4. Write the change.
5. Call `private.refresh_order_status`.
6. Call `private.notify`, as listed in PRD section 9.

`get_order_team` below is the reference for this pattern, and it also implements TEC-18.

```sql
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
```

Error codes are raised as `raise exception '<code>'`, and clients read them from `error.message`: `not_authorized`, `order_not_found`, `invalid_order_state`, `invalid_technician`, `invalid_time`, `appointment_not_started`, `clock_already_running`, `break_already_open`, `photo_limit_reached`, `correction_window_closed`, `no_signature_reason_required`, `open_orders_exist`, `name_mismatch`, `company_not_found`, `manager_limit_reached`, `invalid_input`.

`invalid_input` covers values that fail a table constraint, such as a phone that is not in the international format (A-26). The Edge Functions add the Supabase Auth codes `email_exists`, `weak_password`, and `same_password`, plus `ban_failed` when deactivation succeeded but the ban did not.

### 8.2 Manager writes

All types in the signatures below are in `public`. Status values use the enum names from section 3.2.

| Function | Allowed when | Effect |
| --- | --- | --- |
| `create_work_order(p_job_title text, p_client_name text, p_client_address text, p_contact_number text, p_description text, p_priority order_priority, p_category order_category, p_scheduled_start timestamptz, p_estimated_minutes integer, p_technician_ids uuid[] default '{}', p_checklist text[] default '{}') returns uuid` | Always | Takes the next order number from `companies`, adds the technicians as `pending` and the checklist, refreshes the status, and sends `order_assigned` with the title "New work order" and the body `WO-00008 · <job title> · 12 Nov, 09:00` (Ljubljana time). `p_estimated_minutes` must be 15 to 480 (`invalid_input`). Technicians must be active and in the company, or it raises `invalid_technician`. A repeated technician ID counts once. Blank checklist entries are dropped. With no technicians the order stays `new`. |
| `update_work_order(p_order_id uuid, p_job_title text, p_client_name text, p_client_address text, p_contact_number text, p_description text, p_priority order_priority, p_category order_category, p_scheduled_start timestamptz, p_estimated_minutes integer) returns void` | Not `completed` or `cancelled` (A-7) | Updates the fields and keeps the status. Sends `order_edited` to assigned technicians with the title "Work order updated" and the body `WO-00042 · <job title> · 12 Nov, 09:00`. It writes nothing and sends nothing when no field changed. The same 15 to 480 minute rule as create applies, and a failed check raises `invalid_input`. An address change resets the coordinates through a trigger. |
| `set_checklist_items(p_order_id uuid, p_items jsonb) returns void` | Not `completed` or `cancelled` | Replaces the list from `[{ "id": uuid or null, "label": text }]`. Array order sets `position`, and retained IDs keep their ticks (`done_at`, `done_by`). Blank labels are dropped, and an ID that is not an item of the order raises `invalid_input`. Sends `order_edited` (same texts as `update_work_order`), unless the items, labels and order did not change. |
| `set_order_technicians(p_order_id uuid, p_technician_ids uuid[]) returns void` | `new`, `waiting`, `scheduled` (A-7) | Adds new technicians as `pending` and removes the others. Closes a removed technician's pending decline as `approved`. Refreshes the status and sends `order_assigned` to the new technicians. Raises `invalid_technician` for an inactive user, a non-technician, or another company. |
| `schedule_work_order(p_order_id uuid, p_scheduled_start timestamptz, p_estimated_minutes integer, p_technician_ids uuid[]) returns void` | `new`, `waiting`, `scheduled` (A-7, A-60) | One atomic write for the calendar's drop, move, reassign, resize and unassign (MGR-16). `p_estimated_minutes` must be 15 to 480 (`invalid_input`), and the technicians must be active and in the company (`invalid_technician`). A repeated ID counts once. Updates `scheduled_start` and `scheduled_end` when they change, then diffs the technicians like `set_order_technicians`: new ones are added as `pending`, and a removed technician's pending decline closes as `approved`. Refreshes the status. Sends `order_edited` ("Work order updated") to the technicians who stay, only when the slot changed, and `order_assigned` ("New work order") to the new technicians, both with the body `WO-00042 · <job title> · 12 Nov, 09:00` for the new start. Removed technicians get nothing (section 12). With nothing changed it writes and sends nothing. |
| `cancel_work_order(p_order_id uuid) returns void` | `new`, `waiting`, `scheduled` (AC-10) | Sets `cancelled`, `cancelled_at`, and `cancelled_by`. Sends `order_cancelled` with the title "Work order cancelled" and the body `WO-00042 · <job title> · 12 Nov, 09:00`. |
| `decide_decline_request(p_request_id uuid, p_approve boolean) returns void` | Request is `pending`; order is `waiting` or `scheduled` (A-6, A-81) | Closes the request as `approved` or `rejected` with `decided_by` and `decided_at`. Approval deletes the technician's row, and the history stays in `order_decline_requests`. Rejection sets `accepted` and keeps an earlier `confirmed_at`. Refreshes the status, so the order becomes `new` when nobody is left (AC-5). Sends `decline_approved` with the title "Decline request approved", or `decline_rejected` with "Decline request rejected", to that technician, with the body `WO-00042 · <job title> · 12 Nov, 09:00` (A-82). Raises `not_authorized` for a caller who is not an active manager, `invalid_input` for a null parameter, `order_not_found` for a request of another company, and `invalid_order_state` when the request is no longer pending, the order has another status, or the technician's confirmation is not `decline_requested`. |
| `finish_work_on_behalf(p_order_id uuid, p_technician_id uuid, p_finished_at timestamptz, p_started_at timestamptz default null, p_no_signature_reason text default null) returns order_status` | `waiting`, `scheduled`, `in_progress`; `now() >= scheduled_start`; technician not finished (A-13) | See the rules below. Implemented in the `manager_finish_on_behalf` migration (task 011). |

Rules for `finish_work_on_behalf`:

- `p_started_at` is required if the technician never started, and must be `null` otherwise. In the first case, `started_by` is the manager.
- `p_finished_at` must not be in the future or before the start.
- An open break on this order ends at `p_finished_at`, or at its own start if that is later.
- `work_seconds` comes from `private.personal_work_seconds`, so entered times count in statistics like measured times (PRD section 8).
- The technician's `confirmation` becomes `accepted`, and a pending decline request closes as `rejected`.
- If this closes the last open part and no signature exists, `p_no_signature_reason` is required and is written to `order_signatures`.
- Sends nothing, even when it completes the order (A-85).

### 8.3 Technician writes

"Field edits open" means `private.field_edits_open` returns true: the order is `in_progress`, or `completed` and `now() <= corrections_until`. This window applies to the caller's comment, the signature or reason, and photos. It does not change status or time.

| Function | Allowed when | Effect |
| --- | --- | --- |
| `accept_order(p_order_id uuid) returns void` | Own confirmation is `pending`; order is `waiting` or `in_progress` | Sets `accepted` and refreshes the status. |
| `request_decline(p_order_id uuid, p_reason text) returns void` | Own confirmation is `pending` or `accepted`; order is `waiting` or `scheduled` (A-6) | Sets `decline_requested`, adds a request, refreshes the status, and sends `decline_requested` to the company's active managers. |
| `start_work(p_order_id uuid) returns void` | Own confirmation is `accepted`; own state is `not_started`; order is `scheduled` or `in_progress` (A-4); no running clock (A-5) and no open break | Sets `working`, `started_at`, and `started_by`, then refreshes the status. |
| `finish_work(p_order_id uuid) returns order_status` | Own state is `working` or `on_break`; order is `in_progress` | Ends any open break, saves `work_seconds`, and refreshes the status. The app prompts for a signature when the returned status is still `in_progress` and everyone has finished (A-12). When the last Finish completes the order, because a signature or reason already exists, it sends `order_completed` to the company's active managers (A-85). An earlier Finish on an order with several technicians sends nothing. |
| `start_break() returns uuid` | No open break | Adds a break. If a clock is running, sets `on_break` and links the order. |
| `end_break() returns void` | A break is open | Ends the break. A linked order's state returns to `working`. |
| `set_checklist_item(p_item_id uuid, p_done boolean) returns void` | Order is `in_progress` | Sets or clears `done_at` and `done_by`. The checklist is locked once `completed`. |
| `set_my_comment(p_order_id uuid, p_comment text) returns void` | Field edits open | Updates the caller's own `comment`. |
| `add_order_photo(p_order_id uuid, p_storage_path text) returns uuid` | Field edits open | Checks that the path belongs to this order and the object exists, takes a free slot, or raises `photo_limit_reached`. |
| `remove_order_photo(p_photo_id uuid) returns text` | Field edits open | Deletes the row and returns the path for Storage removal. Any technician on the order can do this. |
| `record_signature(p_order_id uuid, p_storage_path text, p_signer_name text) returns text` | Field edits open | Inserts or replaces the row, refreshes the status, and returns the old path or `null`. Sends `order_completed` to the company's active managers only when the status changes from `in_progress` to `completed` (A-85). A correction in the 1-hour window sends nothing. |
| `record_no_signature(p_order_id uuid, p_reason text) returns text` | Field edits open. A manager of the company can also call it on an `in_progress` order where everyone has finished. | Same as above, with a reason. Sends `order_completed` the same way, on the technician path only. The manager path sends nothing (A-85). |

### 8.4 Shared writes

| Function | Effect |
| --- | --- |
| `mark_notifications_read(p_notification_ids uuid[] default null) returns void` | Marks the caller's notifications as read. `null` marks all of them. |
| `register_push_token(p_token text) returns void` | Saves the token for the caller, and moves it if another user held it. |
| `unregister_push_token(p_token text) returns void` | Removes the caller's token, for use at sign-out. |

### 8.5 Read functions

These are `security invoker` in `public`, so RLS applies and no `private` layer is needed. Revoke `EXECUTE` from `public` and `anon`, and grant it to `authenticated`. Date ranges are half-open (`>= p_from`, `< p_to`). The app calculates them in `Europe/Ljubljana`, and grouping inside the function uses `private.app_timezone()`.

| Function | Used for | Definition |
| --- | --- | --- |
| `get_schedule_conflicts(p_technician_ids uuid[], p_start timestamptz, p_end timestamptz, p_exclude_order_id uuid default null) returns table (technician_id uuid, work_order_id uuid, order_code text, job_title text, scheduled_start timestamptz, scheduled_end timestamptz)` | MGR-7, AC-12 | Orders that overlap the range, where that technician is `accepted` and the order is not `completed` or `cancelled`. It warns only and blocks nothing. |
| `get_technician_stats(p_technician_id uuid, p_day_from timestamptz, p_day_to timestamptz, p_month_from timestamptz, p_month_to timestamptz) returns table (today_orders integer, today_in_progress integer, month_completed integer, month_work_seconds bigint, month_average_work_seconds integer)` | MGR-12, A-33 | One row for a technician of the caller's company, none otherwise. Today counts the technician's orders that start in the day range and are not `cancelled`. The month values use the technician's `finished_at` in the month range, like `get_my_statistics`. |
| `get_technician_daily_activity(p_technician_id uuid, p_from timestamptz, p_to timestamptz) returns table (day date, completed_orders integer, work_seconds bigint)` | MGR-12, A-34 | Days with finished work, grouped by `finished_at` in `private.app_timezone()`. The app fills the empty days. |
| `get_technician_orders(p_technician_id uuid, p_search text default null, p_status order_status default null, p_priority order_priority default null, p_category order_category default null, p_from timestamptz default null, p_to timestamptz default null, p_sort text default 'appointment', p_limit integer default 20, p_offset integer default 0) returns table (id, order_code, job_title, client_name, scheduled_start, scheduled_end, estimated_minutes, status, priority, category, confirmation, work_state, assigned_at, total_count)` | MGR-12, A-36 | The technician's orders. Search uses `strpos` over the lower-cased order code, job title and client name. `p_from` and `p_to` filter `scheduled_start`. `p_sort` is `assigned` (newest assignment first) or `appointment` (newest first). `total_count` is the count before the limit. |
| `get_work_orders(p_search text default null, p_statuses order_status[] default null, p_priority order_priority default null, p_from timestamptz default null, p_to timestamptz default null, p_finished_from timestamptz default null, p_finished_to timestamptz default null, p_sort text default 'newest', p_limit integer default 10, p_offset integer default 0) returns table (id, order_code, job_title, client_name, client_address, scheduled_start, scheduled_end, estimated_minutes, status, priority, category, technician_names text[], total_count)` | MGR-2, MGR-5, A-38, A-44, A-45 | The company's orders from `private.managed_company_id()`. A null or empty `p_statuses` means every status. `p_from` and `p_to` filter `scheduled_start`, and `p_finished_from` and `p_finished_to` filter `finished_at`. `p_sort` is `newest` (newest appointment first, `scheduled_start desc, id`) or `earliest` (`scheduled_start asc, id`), and any other value means `newest`. Search uses `strpos` over the lower-cased order code, job title, client name and client address. `technician_names` lists the assigned technicians in assignment order. The limit is clamped to 1 to 50. `total_count` is the count before the limit. |
| `get_work_order_counts(p_search text default null, p_priority order_priority default null, p_from timestamptz default null, p_to timestamptz default null, p_finished_from timestamptz default null, p_finished_to timestamptz default null) returns table (status order_status, order_count integer)` | MGR-5, A-38, A-44 | Orders per status for the same filters as `get_work_orders`, without the status filter. A status with no orders has no row. |
| `get_technician_workload(p_from timestamptz, p_to timestamptz) returns table (technician_id uuid, scheduled_minutes integer, order_count integer)` | MGR-3, A-65 | `waiting`, `scheduled`, and `in_progress` orders that start in the range. `scheduled_minutes` sums `estimated_minutes`. A technician without such an order has no row. Implemented in the `manager_calendar` migration (task 008). Also used by the dashboard workload card (A-84). |
| `get_calendar_entries(p_from timestamptz, p_to timestamptz) returns table (id uuid, order_code text, job_title text, client_name text, client_address text, category order_category, priority order_priority, status order_status, scheduled_start timestamptz, scheduled_end timestamptz, estimated_minutes integer, technician_id uuid, confirmation confirmation_state, work_state work_state, started_at timestamptz, finished_at timestamptz, entered_by_manager boolean)` | MGR-14, A-62, A-69 | One row for each order and technician pair, for company orders that are not `cancelled`. A row qualifies when the planned slot, or that technician's actual work (`started_at` to `finished_at`, or to now while unfinished), overlaps the range. `started_at` and `finished_at` are the technician's own. `entered_by_manager` is true when `started_by` or `finished_by` differs from the technician. Ordered by `scheduled_start`. |
| `get_manager_dashboard(p_from timestamptz, p_to timestamptz) returns table (urgent_open integer, active integer, completed integer, average_duration_seconds integer)` | MGR-1, A-1, A-3, A-42 | One row. Urgent counts `urgent` orders that are `new`, `waiting`, `scheduled`, or `in_progress`, and active counts `waiting`, `scheduled`, and `in_progress`. Both ignore the range. Completed and average use `completed` orders with `finished_at` in the range, and the average is `null` without any. The web dashboard calls it twice: for today until now, and for yesterday until the same time. |
| `get_manager_daily_completed(p_from timestamptz, p_to timestamptz) returns table (day date, completed_orders integer, average_duration_seconds integer)` | A-43 | Days with `completed` orders of the company, grouped by `finished_at` in `private.app_timezone()`. The average is the mean `duration_seconds`. The app fills the empty days. |
| `get_my_statistics(p_from timestamptz, p_to timestamptz) returns table (completed_orders integer, work_seconds bigint, average_work_seconds integer)` | TEC-13 | Uses the caller's rows, with the caller's `finished_at` in the range (A-17). Work seconds cover all of the caller's finished rows. The count and average cover `completed` orders only. |
| `get_my_weekly_completed(p_weeks integer default 12) returns table (week_start date, completed_orders integer)` | TEC-13 | Monday-based weeks in `private.app_timezone()`. |

### 8.6 Service-only functions

Edge Functions call these with the secret key, and they are granted only to `service_role`. They take `p_actor_id` from the verified JWT and check rights in SQL: the administrator manages companies and managers, and a manager manages technicians in their own company. They can be `security invoker`, because `service_role` bypasses RLS.

| Function | Effect |
| --- | --- |
| `account_assert_can_create(p_actor_id uuid, p_role app_role, p_company_id uuid, p_count integer default 1) returns void` | Runs before any Auth user is created. Checks that the actor is the administrator, that the company exists (`company_not_found`; `p_company_id` is null for a new company), and that active managers plus `p_count` stay at most 3 (`manager_limit_reached`). Other roles raise `not_authorized` until the manager task adds technicians. |
| `company_create(p_actor_id uuid, p_name text, p_industry text, p_country_code text, p_city text, p_address text, p_phone text, p_email text, p_working_days smallint[] default null, p_work_start time default null, p_work_end time default null, p_managers jsonb default '[]') returns uuid` | Administrator only. In one transaction: the company, a profile with `must_change_password = true` for each `{ user_id, full_name, email, phone }` in `p_managers` (at most 3), and the log entries. Normalizes the phone, email, country, and weekdays. Constraint failures raise `invalid_input`. |
| `account_create_profile(p_actor_id uuid, p_user_id uuid, p_role app_role, p_company_id uuid, p_full_name text, p_email text, p_phone text default null) returns void` | Locks the company row, counts active managers, raises `manager_limit_reached` at 3, inserts the profile with `must_change_password = true`, and logs `user_created`. |
| `account_assert_manageable(p_actor_id uuid, p_target_id uuid) returns void` | Raises `not_authorized` when the actor cannot manage the target. The administrator manages active managers, and an active manager manages active technicians of their own company. Deactivated accounts are not manageable. |
| `account_mark_password_temporary(p_actor_id uuid, p_target_id uuid) returns void` | Sets `must_change_password = true` and logs `password_reset`. |
| `account_deactivate(p_actor_id uuid, p_target_id uuid) returns void` | Sets `deactivated_at` and logs `user_deactivated`. An already deactivated account is left as is, with no second entry, so a failed ban can be retried. A manager can deactivate a technician of their own company, and then `open_orders_exist` is raised if the technician has an unfinished row on a `waiting`, `scheduled`, or `in_progress` order (AC-17, A-14). |
| `account_log_password_changed(p_actor_id uuid) returns void` | Logs `password_changed` for the actor's own account when the actor is a manager (A-28). Other roles write nothing. |
| `company_prepare_deletion(p_actor_id uuid, p_company_id uuid, p_confirm_name text) returns uuid[]` | Administrator only. Raises `company_not_found`, and `name_mismatch` unless the trimmed name matches exactly, letter case included. Returns the IDs of every profile in the company, deactivated ones included. Writes nothing. |
| `company_delete(p_actor_id uuid, p_company_id uuid, p_confirm_name text) returns void` | Administrator only. Locks the company and repeats both checks. Logs `company_deleted` with `{ "user_count": n, "order_count": m }` while the company exists, so the entry keeps its name and code, then deletes the company, and the database cascades to its rows. The entry's `company_id` becomes `null`. |

### 8.7 Administrator functions

The web app calls these with the administrator's session. They follow section 8.1: a `security definer` function in `private` with a `security invoker` wrapper in `public`, identity from `private.is_system_admin()`, and `not_authorized` for anyone else. `EXECUTE` goes to `authenticated` only.

| Function | Used for | Effect |
| --- | --- | --- |
| `update_company(p_company_id uuid, p_name text, p_industry text, p_country_code text, p_city text, p_address text, p_phone text, p_email text, p_working_days smallint[] default null, p_work_start time default null, p_work_end time default null) returns text[]` | ADM-9 | Compares the normalized values with the stored ones. With no change it writes nothing and returns `{}`. Otherwise it updates the row, logs one `company_updated` entry with `{ "changed_fields": [...] }` and, on a rename, `previous_name`, and returns the changed field names. The field names are the column names, with `working_hours` for the start and end together. Raises `company_not_found` and `invalid_input`. |
| `get_admin_overview() returns table (company_count integer, manager_count integer, technician_count integer)` | ADM-7 | Counts companies and active managers and technicians. The administrator is not counted. |
| `get_admin_companies(p_company_id uuid default null, p_search text default null, p_has_manager boolean default null) returns table (id, company_code, name, industry, country_code, city, address, phone, email, working_days, work_start, work_end, created_at, manager_count, manager_names text[], technician_count)` | ADM-1, ADM-8, ADM-9 | Company rows, newest first, with active manager names and counts. The administrator cannot read technician rows, so technicians are a number only. Search uses `strpos` over the lower-cased name and code, so no LIKE escaping is needed. |

## 9. Edge Functions that depend on this schema

Each function verifies the caller's JWT first, and that user ID becomes `p_actor_id`. Row-level access for the caller uses a client that carries the caller's token, because a secret key only bypasses RLS on a request with no user token.

| Function | Steps |
| --- | --- |
| `create-company` | `account_assert_can_create(actor, 'manager', null, n)` for 0 to 3 managers. For each manager, a generated password and `admin.createUser({ email, password, email_confirm: true })`. Then `company_create` with the new user IDs. If any step fails, the Auth users created so far are deleted, so nothing remains (A-27, P-3). Returns the code and the credentials once. |
| `create-account` | `account_assert_can_create`, a generated password and `admin.createUser`, then `account_create_profile`. If the second step fails, `admin.deleteUser`. A user with no profile sees no data. Returns the credentials once. |
| `reset-password` | `account_assert_manageable`, a generated password and `admin.updateUserById(id, { password })`, then `account_mark_password_temporary`. The order matters, because the Auth trigger clears the flag. The Admin API also ends every session of that user. |
| `deactivate-account` | `account_deactivate`, then `admin.updateUserById(id, { ban_duration: '876000h' })`. The ban also ends the user's sessions. `account_deactivate` is idempotent, so a failed ban can be retried. |
| `change-password` | The first sign-in (AC-3). Checks that the caller is active and still has a temporary password, then changes the password through Auth's user endpoint (`PUT /auth/v1/user`) with the caller's own token, then `account_log_password_changed`. The Admin API is not used here, because it ends the caller's own session (checked on 2026-11-08). The user endpoint keeps it and refuses the temporary password itself (`same_password`). |
| `change-email` | Verifies the current password with a separate, sessionless sign-in, then checks `profiles.email` for the new address on another account and returns `email_exists` (409) if it is taken, because `updateUserById` reports a taken address as a 500 with no code. Then `admin.updateUserById(id, { email, email_confirm: true })`, looking up the address once more if that call fails without a code. The Auth trigger updates `profiles.email`. |
| `change-own-password` | A signed-in, active caller changes their own password in profile settings (MGR-18, A-79). Verifies the current password with a separate, sessionless sign-in (`wrong_password`) and revokes that check session, then changes the password through Auth's user endpoint (`PUT /auth/v1/user`) with the caller's own token, so the session survives. Auth refuses an unchanged password (`same_password`). Then `account_log_password_changed` (A-80). |
| `delete-company` | `company_prepare_deletion`, removes both buckets' `{company_id}/` files through Storage (up to 1,000 per call), `company_delete`, then `admin.deleteUser` for each saved ID. Auth users go last, because removing one first cascades to its profile while orders still reference it. A Storage failure returns `unexpected` before any row changes, so a retry is safe. Returns `{ company_id }`, plus `leftover_user_ids` when an Auth user could not be removed. Such a user has no profile and sees no data. |
| `order-route` | Reads the order with the caller's token to prove access. Geocodes if `geocode_status = 'pending'`, saves the result with the secret key, and returns the route. A saved `not_found` avoids repeat provider calls. |
| `send-push` | Uses `verify_jwt = false` and accepts only the secret key. Sends through Expo, sets `push_sent_at`, and deletes tokens that Expo reports as unregistered. |

The first password change, from a temporary password, goes through `change-password`, which writes the log entry (A-29). A manager's later change in profile settings (MGR-18) goes through `change-own-password`, which writes the same log entry (A-80), because `supabase.auth.updateUser` cannot call `account_log_password_changed`, which is `service_role` only. The administrator's profile settings (ADM-6) decide their own route. In both cases the Auth trigger clears `must_change_password`.

Edge Function inputs are validated with Zod (`npm:zod@4`). Failures return `{ "code": "..." }` with the codes from section 8.1, and `email_exists` also returns the email.

The first administrator is created by the setup script, which calls `admin.createUser` and inserts the `system_admin` profile with the secret key and `must_change_password = false`, because that password is permanent (PRD A-20).

## 10. Project settings

These settings are not part of the migrations.

| Area | Setting | Reason |
| --- | --- | --- |
| Data API | Expose only `public`, and leave `pg_graphql` disabled | `private` stays unreachable |
| Auth | Disable **Allow new users to sign up** | Accounts are created only through the Admin API |
| Auth | Disable **Confirm email** | There is no email provider |
| Auth | Disable **Secure password change** | It sends a code by email for sessions older than 24 hours |
| Auth | Leave security notification emails off | There is no email provider |
| Realtime | Disable **Allow public access** | Enforces private channels |
| Vault | Add the secrets from section 7.4 | Needed for push |
| Edge Functions | Add the openrouteservice key as a secret | Keeps it on the server |
| Keys | Use publishable and secret keys only | Legacy keys are being retired |

Confirm in the first setup step that `admin.createUser` still works with sign-ups disabled, because the Supabase docs do not state this directly.

## 11. PRD traceability

| Requirement | Database mechanism |
| --- | --- |
| AC-1, AC-2 | RLS, `SELECT`-only grants, and composite foreign keys. Application limits per role are enforced in the apps. |
| AC-3 | `must_change_password`, identity helpers, and the Auth trigger |
| AC-4, AC-5, AC-6 | `refresh_order_status` and the section 8 contracts |
| AC-7 | `personal_work_seconds` and `duration_seconds` |
| AC-8 | `refresh_order_status` checks finished rows and `order_signatures`, not the checklist |
| AC-9 | `finish_work_on_behalf`, with `started_by` and `finished_by` |
| AC-10 | `cancel_work_order` status check and `get_manager_dashboard` filter |
| AC-11 | `order_photos.slot` and the Storage insert policy |
| AC-12 | `get_schedule_conflicts` |
| AC-13 | `get_calendar_entries` over `order_technicians` and `work_orders`, `technician_breaks` read through RLS, and `schedule_work_order` for the drag-and-drop changes (A-58 to A-61) |
| AC-14 | Coordinates and `geocode_status` on `work_orders`, and `order-route` |
| AC-16 | `notifications`, `push_tokens`, and `dispatch_notification` |
| AC-17 | `account_deactivate` |
| AC-18 | Cascades from `companies`, and `delete-company` for files and Auth users |
| AC-20 | `change-own-password`, `change-email`, and the Auth trigger |
| TEC-18 | `get_order_team` |
| TEC-19 | `corrections_until` and `field_edits_open` |

AC-15, AC-19, and AC-21 are application behavior and need no database support.

## 12. Decisions to review

The PRD does not settle these points. The schema uses the choice shown here.

| Topic | Choice in this schema |
| --- | --- |
| Account name | `profiles.full_name` is required when an account is created. PRD section 5 lists only email and temporary password, but calendars and order screens need a name. |
| Extra Edge Functions | `change-email` and `send-push` are needed, although PRD section 11 does not list them. Only the Admin API can change an email without sending a verification email. |
| Other technicians after a manager enters work | The order moves to `in_progress`. A technician still `pending` must accept before starting and can no longer decline (A-6). A manager can also enter their time. |
| Stuck orders | If everyone has finished and no technician records a signature or reason, a manager can record the reason. Otherwise the order could stay `in_progress` indefinitely. |
| Colleague visibility | Technicians see colleagues' names only, not their comments, time, or state. |
| Correction window | It starts when the order first becomes `completed` and does not extend. Managers cannot correct field data, and a correction does not notify anyone. |
| Field edits before work starts | Photos, comments, and signatures are available only from `in_progress`, so not on an order that has not started. |
| Removed technicians | A technician who is replaced gets no notification, because PRD section 9 does not list this event. |

## 13. Verification

On 2026-11-07, all SQL blocks in this document except the manual Vault block were run in order on PostgreSQL 17.5 (PGlite). Minimal stand-ins replaced the Supabase `auth`, `storage`, `realtime`, `net`, and `vault` objects, and the old default grants were switched on as a worst case. All 163 checks passed. They cover:

- Company isolation, what each role can read, and the block on direct writes
- Constraints, including the photo limit, one running clock, and the signature rule
- Status and time rules through `refresh_order_status` and `personal_work_seconds` (AC-4, AC-5, AC-7, AC-8)
- Storage and Realtime policies, the correction window, and notification triggers
- Company deletion cascades (AC-18)
- Static checks modeled on advisor lints 0001, 0006, 0010, 0011, 0013, 0028, and 0029

Not yet verified:

- **A real Supabase project.** The managed objects can differ from the stand-ins. Run the migration on the local stack first, then run the Security and Performance Advisors.
- **The functions in section 8.** Only `get_order_team` has a body so far. Each function needs its own tests when it is written.
- **Connected services.** Auth Admin API calls, the Storage API, Realtime delivery, `pg_net`, Vault, and Expo Push were not exercised.
