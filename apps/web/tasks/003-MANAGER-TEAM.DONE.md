# 003 — Manager shell and team

| | |
| --- | --- |
| **Status** | TODO. Backend steps 1 to 6 can start once this plan is approved. The screens (steps 7 and 8) wait for the prototype. |
| **Build step** | PRD 12.4, step 3 (Manager: technicians), plus the manager shell for the later steps |
| **Date** | 2026-11-09 |
| **Sources** | `docs/PRD.md` sections 4, 5, 7.2, 13 · `docs/DB.md` sections 3.3, 3.10, 4, 8.5, 8.6, 9 · `docs/Tech.md` sections 6, 7, 11 · `docs/Design.md` sections 2.5, 5, 6 |

## Context

A manager who signs in lands on `/dashboard`. That page is a placeholder from task 002 with its own header. There is no manager layout, no navigation, and no other manager route.

This task does three things:

1. Builds the manager shell: a header with navigation, a notification bell, and a profile menu.
2. Adds empty pages for the sections that later tasks fill.
3. Builds the Team page, where a manager adds technicians and sees them (MGR-12).

Current state, checked on 2026-11-09 through the Supabase MCP:

- 6 migrations are applied. The latest is `20261108191643_admin_companies_and_activity`.
- The database holds 1 administrator, 4 managers (3 active), and 0 technicians.
- `profiles` has no specialization column. A technician has no readable ID, only `profiles.id`.
- The database refuses to create a technician:
  - `account_assert_can_create` and `account_create_profile` accept only the administrator creating managers.
  - `create-account` sends `p_role: "manager"` in every call.
- The `technician_availability` view (DB.md 3.10) already derives On site, On break, and Available (A-11).
- `globals.css` has no availability tokens.

## Decisions from the scoping questions (2026-11-09)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Navigation | Dashboard, Work orders, Calendar, Team. Workload (MGR-3) becomes a section of the Dashboard in a later task, not a navigation item. |
| 2 | Header extras | A notification bell (MGR-17) and a profile menu with a dropdown (MGR-18). |
| 3 | Bell | Opens a panel that says "No notifications yet." Live notifications come with PRD step 7. |
| 4 | Profile menu | Shows the name, email, and role, a "Profile settings" link to the empty `/profile` page, and Sign out. |
| 5 | Other pages | Dashboard, Work orders, Calendar, and Profile show only their page heading. |
| 6 | Prototype | The team supplies one before the screens are built. |
| 7 | Specialization | Free text. This is a new product decision. |
| 8 | Specialization count | 1 to 3 per technician, required. |
| 9 | Specialization input | A tag input: Enter adds a tag and X removes it. Each tag has at most 50 characters, and a duplicate that differs only in letter case is refused. |
| 10 | Technician code | None. The internal UUID is never shown. |
| 11 | Name | One Full name field, stored in `profiles.full_name`. |
| 12 | Phone | Optional, in the international format (A-26). A card without a phone shows no phone row. |
| 13 | Password | Generated as in A-27 and shown once to the manager in the credentials dialog. |
| 14 | On site | As in A-11: the technician's own clock is running. This comes from `technician_availability`. |
| 15 | On break | A separate state. There are 4 stat cards: Total, On site, On break, and Available. The status filter is All, On site, On break, Available. |
| 16 | Today line | Counts the orders assigned to the technician whose appointment starts today in `Europe/Ljubljana`, excluding `Cancelled`. Pending confirmations and `Completed` orders count. "In progress" counts the orders with status `In progress`. |
| 17 | Order | Alphabetical by name. |
| 18 | Pagination | 12 per page, which is 4 columns × 3 rows at full width. The page number and the filters live in the URL. |
| 19 | Card buttons | Schedule goes to `/calendar?technician=<id>`, and Details goes to `/team/<id>`. Both pages show only a heading in this version. |
| 20 | Refresh | Data loads with the page. There is no Realtime in this task. |

Defaults chosen without a question. Change them at plan review if needed:

- **Search:** one field. It matches the name, email, phone, and specializations, ignoring letter case. Spaces and dashes in a phone search are ignored. URL parameter: `q`.
- **Specialization filter:** the options are the distinct specializations of the company's active technicians, merged when they differ only in letter case. Each option uses the most common spelling, and the alphabetically first spelling on a tie. URL parameter: `specialization`.
- **Status filter:** URL parameter `status`, with the values `on_site`, `on_break`, and `available`.
- **Deactivated technicians** are left out of the list and the counts. Deactivation itself is MGR-13, in a later task.
- **Who creates technicians:** any active manager of the company, with no limit on the number of technicians. The administrator cannot create technicians (PRD section 4).
- **Activity log:** technician creation is logged as `user_created`, with the manager as the actor. DB.md 3.11 already plans this, and A-28 lists "account created".
- **Routes:** `/orders` for Work orders, and `/team` for Team.

## New and changed PRD decisions

These go into PRD section 13, in a new table for this task.

| ID | Topic | Decision |
| --- | --- | --- |
| A-31 | Manager navigation | Dashboard, Work orders, Calendar, and Team, plus a notification bell and a profile menu. Workload is part of the Dashboard. |
| A-32 | Technician details | Full name, email, an optional phone in the international format (A-26), and 1 to 3 specializations. Specializations are free text of at most 50 characters each, with no repeats that differ only in letter case. Technicians have no readable code. |
| A-33 | Team availability | The Team page counts active technicians as Total, On site, On break, and Available, as derived in A-11. Deactivated technicians are not shown. |
| A-34 | Today's orders | A technician's card counts the orders whose appointment starts today, excluding `Cancelled`, and how many of them are `In progress`. |
| A-35 | Team list | Alphabetical, 12 per page, with search, status, and specialization filters kept in the URL. |

Changes to existing decisions:

- **A-27** now reads "New managers, new technicians, and password resets get a generated…".
- **A-28** adds: "Technician accounts created by a manager are logged as account created."

## Scope

**Included**

- **Migration:** the `profiles.specializations` column, technician creation in `account_assert_can_create` and `account_create_profile`, and the read function `get_team_technicians`.
- **`create-account` Edge Function:** a `technician` role with specializations.
- **Manager shell:** the `(manager)` layout, a navy header with navigation, the bell panel, and the profile menu.
- **Heading-only pages:** `/dashboard`, `/orders`, `/calendar`, `/profile`, and `/team/[id]`.
- **`/team`:**
  - the Add technician button and dialog, followed by the credentials dialog
  - 4 stat cards
  - search, status, and specialization filters
  - a card grid with pagination
  - empty states
- **Availability tokens** from Design.md 2.5 in `globals.css`.
- **Documentation:** the decisions above, the DB.md contracts, and the Tech.md routes.

**Excluded**

- Dashboard metrics and Workload (MGR-1 to MGR-3), work orders (MGR-4 to MGR-11), and calendar content (MGR-14 to MGR-16)
- Notification content and Realtime (MGR-17), and profile settings content (MGR-18)
- Editing technicians, resetting their passwords, and deactivating them (MGR-13)
- The technician details page and the per-technician schedule, apart from their empty routes
- Live updates on the Team page
- Anything on mobile. Technicians still cannot sign in anywhere, and the web app tells them to use the Android app.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| T-1 | A manager sees a navy header with Dashboard, Work orders, Calendar, and Team. The current section is highlighted, and `/team/<id>` highlights Team. |
| T-2 | The bell opens a panel with "No notifications yet." |
| T-3 | The profile menu shows the name, email, and role, a Profile settings link to `/profile`, and Sign out. Sign out returns to `/login`. |
| T-4 | `/dashboard`, `/orders`, `/calendar`, and `/profile` show only their page heading. |
| T-5 | An administrator who opens any manager route goes to `/admin`. A manager who opens `/admin` goes to `/dashboard`. Without a session, each route goes to `/login`. |
| T-6 | `/team` shows an Add technician button and 4 stat cards: Total, On site, On break, and Available. Filters do not change the cards. With no technicians, every card shows 0 and the list shows an empty state with Add technician. |
| T-7 | The Add technician dialog rejects these without sending a request: an empty name, an invalid email, a phone outside the international format, no specialization, a fourth specialization, a specialization over 50 characters, and a duplicate that differs only in letter case. |
| T-8 | A valid submission creates an Auth user and a `profiles` row with `role = technician` and the manager's `company_id`. The row also has `must_change_password = true`, trimmed specializations, and the normalized phone or `null`. The password appears once, the new card appears, and Total and Available each go up by 1. |
| T-9 | An email that already exists shows "An account with the email … already exists.", and the dialog keeps the entered values. |
| T-10 | Calling `create-account` directly as a manager with another company's ID returns `not_authorized`, and so does an administrator creating a technician. Neither call creates an Auth user (AC-1). |
| T-11 | The activity log has an "Account created" entry with the manager as the actor and the technician as the target. |
| T-12 | Search matches the name, email, phone, and specialization, ignoring letter case. The status and specialization filters narrow the list, and the specialization options merge spellings that differ only in letter case. Filters survive a reload, and changing a filter returns to page 1. |
| T-13 | Cards are alphabetical, 12 per page, with pagination shown only when there are more than 12. A page number past the end shows the last page. |
| T-14 | A card shows the name and an availability badge with a dot and a text label. It also shows up to 3 specialization tags, the phone (only if present), the email, the today line, and the Schedule and Details buttons. |
| T-15 | The today line reads "Today: no orders", "Today: 1 order", or "Today: 4 orders (1 in progress)". The part in brackets appears only when it is more than 0, and the count follows decision 16. This is verified with SQL in a rolled-back transaction, because work orders cannot be created in the app yet. |
| T-16 | Schedule opens `/calendar?technician=<id>`. Details opens `/team/<id>`, which shows the technician's name as its heading, and shows 404 for an ID that is not a technician of the manager's company. |
| T-17 | The Supabase advisors report no new security or performance warnings. |

## Architecture and design decisions

### Database

All of this goes in one migration, `supabase/migrations/<timestamp>_manager_technicians.sql`. The code below shows the shape. The migration holds the final SQL.

```sql
-- Free-text specializations (A-32). Only technicians have them.
alter table public.profiles add column specializations text[];

-- 1 to 3 items, each trimmed and 1 to 50 characters long, with no
-- repeats that differ only in letter case.
create function private.valid_specializations(p_items text[])
returns boolean language sql immutable set search_path = '' as $$ ... $$;

alter table public.profiles
  add constraint profiles_specializations_role
    check ((role = 'technician') = (specializations is not null)),
  add constraint profiles_specializations_valid
    check (specializations is null or private.valid_specializations(specializations));
```

- `private.valid_specializations` grants `EXECUTE` to `service_role`, because the profile insert runs as that role.
- **`private.assert_company_manager(p_actor_id uuid, p_company_id uuid)`:** raises `not_authorized` unless the actor is an active manager of that company, with no temporary password.
- **`account_assert_can_create`:** replaced with the same signature.
  - `manager`: the current administrator rules.
  - `technician`: `assert_company_manager`, with no limit.
  - Anything else: `not_authorized`.
- **`account_create_profile`:** dropped and recreated with `p_specializations text[] default null`, because a new parameter would otherwise create an ambiguous overload.
  - The technician branch calls `assert_company_manager`.
  - It normalizes the specializations: trims them, drops empty ones, and drops repeats that differ only in letter case, keeping the first spelling.
  - It inserts the profile with `must_change_password = true` and logs `user_created`.
  - Constraint failures raise `invalid_input`.
  - `EXECUTE` goes to `service_role` only, as before.
- **`public.get_team_technicians`:**

  ```sql
  get_team_technicians(
    p_day_from timestamptz, p_day_to timestamptz,
    p_search text default null,
    p_availability availability_state default null,
    p_specialization text default null,
    p_limit integer default 12, p_offset integer default 0
  ) returns table (
    id uuid, full_name text, email text, phone text, specializations text[],
    availability availability_state, today_orders integer,
    today_in_progress integer, total_count integer
  )
  ```

  - It is a `security invoker` read function, as in DB.md 8.5, so RLS applies. `EXECUTE` goes to `authenticated` only.
  - Rows are limited to `company_id = (select private.managed_company_id())`, so it returns nothing to a technician.
  - It joins `technician_availability` with `profiles`, and counts the assigned orders whose `scheduled_start` is in `[p_day_from, p_day_to)` and whose status is not `cancelled`.
  - Search uses `strpos`, as `get_admin_companies` does, and matches the phone with spaces and dashes removed.
  - The specialization filter compares `lower()` values.
  - Rows are ordered by `lower(full_name)`, then `id`. `total_count` comes from `count(*) over ()`, and `p_limit` is clamped to 1 to 50.
- **Stats and filter options:** the stat counts come from a plain select of `technician_availability`. The specialization options come from a select of the active technicians' `profiles.specializations`. Both read through RLS.

### Edge Function `create-account`

- **Input:** `createAccountBody` becomes a discriminated union on `role`.
  - `role` defaults to `"manager"`, so the administrator screens keep working unchanged.
  - A technician body is `{ role: "technician", company_id, full_name, email, phone?, specializations }`. Specializations are validated with the same rules as the database.
- **Steps:** the same as today, with `p_role` taken from the body and `p_specializations` passed to `account_create_profile`. The rights check is in SQL, so a forged `company_id` fails there.
- **Deploy:** through `deploy_edge_function`, with `create-account/index.ts` and the `_shared/` files.

### Web

| Route | Content |
| --- | --- |
| `/dashboard` | Heading only. This replaces the task 002 placeholder. |
| `/orders` | Heading only |
| `/calendar` | Heading only. It ignores `?technician=` in this version. |
| `/team` | The Team page. URL parameters: `q`, `status`, `specialization`, and `page`. |
| `/team/[id]` | The technician's name as the heading. Any other ID shows 404. |
| `/profile` | Heading only |

**Shell and access**

- `src/app/(manager)/layout.tsx` calls `requireRole("manager")` and reads the company name through RLS. Every page also calls `requireRole` (Tech.md 7.2).
- The header follows the `AdminHeader` pattern: the logo with the company name, `ManagerNav`, `NotificationsBell`, and `UserMenu`.
- The bell is a `DropdownMenu` whose content is the empty state.

**New components in `src/components/manager/`**

- `manager-header`, `manager-nav`, and `notifications-bell`
- `availability-badge`, which shows a dot and a label
- `technician-card`
- `add-technician-dialog`
- `specializations-input`: a tag input built from `InputGroup` and `Badge`. Text left in the field is added when the form is submitted.

**Admin components reused as they are:** `PageHeader`, `ListFilters`, `ButtonLink`, `UserAvatar`, `styles.ts`, and `ui/pagination`.

**Admin components with small changes:**

- `StatCard` and `EmptyState`: new icon keys.
- `UserMenu`: an optional `profileHref` prop.
- `CredentialsDialog`: the account noun becomes a prop, because its alert text currently says "manager".

**Supporting code**

- **Tokens:** `--color-availability-on-site: #10b981`, `--color-availability-on-break: #f59e0b`, and `--color-availability-available: #3b82f6` in `globals.css` (Design.md 2.5).
- **`src/lib/`:**
  - `labels.ts`: `AVAILABILITY_LABELS`
  - `schemas/technician.ts`: the Add technician schema
  - `specializations.ts`: merges the filter options
  - `time.ts`: `dayRange(date)`, which returns the half-open Ljubljana day and handles the 23-hour and 25-hour days.
- **Server Action** `src/app/(manager)/team/actions.ts` `addTechnician`. It follows Tech.md 7.3:
  1. `requireRole("manager")`.
  2. Validate with Zod.
  3. Call `create-account`, with `company_id` taken from the session profile and never from the form.
  4. Map any error code to a message.
  5. `revalidatePath("/team")`, then return the credentials.
- **Team page loading:** after `requireRole`, three reads run in parallel: the stats, the specialization options, and `get_team_technicians` with today's range and the filters.
- **Layout:** the grid has 1 column on phones, 2 from `sm`, 3 from `lg`, and 4 from `xl`. The card layout follows the prototype.

## Prerequisites

1. **Prototype** for the manager shell and the Team page, needed before steps 7 and 8.
2. **Backend review:** Amil reviews the migration and the Edge Function change before they are applied (Tech.md 6, T-10).
3. **Verification account:** add `VERIFY_MANAGER_EMAIL` and `VERIFY_MANAGER_PASSWORD` to the root `.env.local`, for an active manager who has already changed the temporary password. The existing administrator and secret-key entries are used too. Claude never opens this file.
4. **Branch:** `feat/manager-team` from `main`. The uncommitted change to `apps/web/.gitignore` is left alone.

## Implementation steps

1. **Branch and spec:** create the branch, then commit this spec.
2. **Documentation:**
   - PRD section 13: A-31 to A-35, and the changes to A-27 and A-28.
   - DB.md section 3.3: the column. Section 8.5: `get_team_technicians`. Section 8.6: the account functions. Section 9: `create-account`.
   - Tech.md section 7.1: the manager routes and URL parameters.
3. **Migration:**
   1. Write the migration and wait for the review (prerequisite 2).
   2. Apply it with `apply_migration`, and rename the file if the recorded version differs.
   3. Run `get_advisors` for security and performance.
   4. Run `generate_typescript_types`, and write the output to `apps/web/src/lib/database.types.ts`.
4. **Edge Function:** update `_shared/schemas.ts` and `create-account/index.ts`, then deploy.
5. **Web library:** the tokens, labels, `schemas/technician.ts`, `specializations.ts`, `time.ts` `dayRange`, and the small changes to the admin components.
6. **Server Action:** `addTechnician`.
7. **Shell, after the prototype arrives:** the `(manager)` layout, header, navigation, bell, and profile menu, plus the heading-only pages.
8. **Team, after the prototype arrives:** the page, stats, filters, grid, cards, pagination, the Add technician and credentials dialogs, and `/team/[id]`.
9. **Close:** verify, then write the end-of-task report in the Claude.md format.

## Verification

1. **Static checks:** `pnpm typecheck` and `pnpm lint` pass clean, with the output pasted.
2. **Database:**
   1. Query the new column and constraints through the MCP.
   2. In one transaction that ends with `rollback`:
      1. Add one order for today with two technicians, one working and one with an open break, plus one cancelled order.
      2. Set `role authenticated` and the manager's JWT claims.
      3. Call `get_team_technicians` and select `technician_availability`.
      4. Paste the rows (T-15). The rollback leaves no data behind.
3. **API:** write `scripts/verify.ts` and run it with `pnpm tsx --env-file=.env.local scripts/verify.ts`. Paste the output, then delete the file. The script checks:
   1. As the manager, create a technician. Expect credentials.
   2. Repeat the same email. Expect `email_exists`.
   3. Use another company's ID. Expect `not_authorized`.
   4. Send 4 specializations. Expect `invalid_input`.
   5. As the administrator, create a technician. Expect `not_authorized`.
   6. As the manager, call `get_team_technicians`. Expect the new technician as `available`, with 0 orders today.
   7. Remove the test Auth users with the secret key.
4. **Unit tests**, at most 4, run with `pnpm vitest run <file>`:
   - `time.ts` `dayRange`: a normal day, and the 25-hour day in October.
   - `specializations.ts`: merging spellings that differ in letter case.
   - The technician schema: trimming and refusing a duplicate that differs in letter case.
5. **Manual QA (on camera):**
   1. Sign in as a manager. Expect `/dashboard` with the navy header and Dashboard highlighted.
   2. Click Work orders, Calendar, and Team in turn. Expect each page heading and the matching highlight.
   3. Click the bell. Expect "No notifications yet."
   4. Open the profile menu. Expect the name, email, and Manager. Click Profile settings and expect `/profile`.
   5. Open `/team` with no technicians. Expect four cards showing 0 and the empty state.
   6. Click Add technician and submit the empty form. Expect messages under the fields.
   7. Add 4 specializations. Expect the input to stop at 3.
   8. Type "HVAC", then "hvac". Expect the second to be refused.
   9. Add "Ana Novak" with an email, no phone, and the specializations "Air conditioning" and "Heat pumps". Expect the password dialog. Copy the password and close the dialog. Expect Ana's card with no phone row, "Available", and "Today: no orders". Expect Total 1 and Available 1.
   10. Add a second technician with the same email. Expect the "already exists" message.
   11. Add 13 technicians in total. Expect pagination, with 12 cards on page 1 in alphabetical order.
   12. Search "heat". Expect only the technicians with that specialization. Reload, and expect the search to stay.
   13. Choose a specialization in the filter. Expect the list to narrow and page 1 to open.
   14. On a card, click Schedule. Expect `/calendar?technician=…`. Go back and click Details. Expect `/team/<id>` with the technician's name.
   15. Sign in as the administrator and open Activity. Expect "Account created" by the manager for Ana Novak. The dashboard technician count has gone up.
   16. Open `/team` as the administrator. Expect a redirect to `/admin`.

## Known limitations after this task

- Every technician shows as Available, and every today line reads "no orders", until the mobile app and work orders exist.
- The page does not update live. A reload shows new availability.
- Technicians cannot sign in yet, because the Android app is not built.
- Technicians cannot be edited, reset, or deactivated (MGR-13), and have no readable code.
- `/calendar` ignores the `technician` parameter, and `/team/[id]` shows only the name.

## Manual QA

Automated checks completed on 2026-11-09:

- **Static:** `pnpm typecheck` and `pnpm lint` pass clean.
- **Unit tests:** `pnpm vitest run` — 3 files, 12 tests, all pass (`dayRange`, `mergeSpecializations`, technician schema).
- **API:** `scripts/verify.ts` — 9/10 pass. Technician creation, duplicate email, wrong company, 4 specializations, admin-as-technician, `get_team_technicians` RPC, availability, today orders. The activity-log check was a false negative: the FK `ON DELETE SET NULL` cleared `target_user_id` during cleanup; the entry was confirmed in Supabase.
- **Database:** schema, constraints, function grants, and T-15 today-line counts all verified via Supabase MCP.
- **Advisors:** no new security or performance warnings.

The following criteria need manual clicks. Sign in as the verify manager (Erik Cojz).

1. **T-1 Header and nav.** Open `/dashboard`. Expect a navy header with Dashboard, Work orders, Calendar, Team. Dashboard is highlighted. Click each nav item. Expect the matching page heading and highlight. Go to `/team/<id>` of any technician. Expect Team to stay highlighted.
2. **T-2 Bell.** Click the bell icon. Expect a panel with "No notifications yet."
3. **T-3 Profile menu.** Open the profile dropdown. Expect the name, email, and "Manager". Click "Profile settings" → expect `/profile`. Go back, click Sign out → expect `/login`.
4. **T-4 Heading-only pages.** Visit `/dashboard`, `/orders`, `/calendar`, `/profile`. Each shows only its page heading.
5. **T-5 Role redirects.** Sign in as the administrator and open `/team`. Expect a redirect to `/admin`. Sign in as the manager and open `/admin`. Expect a redirect to `/dashboard`. Open `/team` without a session. Expect `/login`.
6. **T-6 Empty team.** (If starting fresh or all technicians removed) Open `/team`. Expect four stat cards showing 0, and an empty state with an "Add technician" button.
7. **T-7 Validation.** Click "Add technician" and submit the empty form. Expect field error messages. Try adding a 4th specialization → input stops at 3. Type "HVAC", then "hvac" → second is refused. Type a 51-character specialization → refused. Enter a non-international phone → refused.
8. **T-8 Create technician.** Add "Ana Novak" with an email, no phone, and specializations "Air conditioning" and "Heat pumps". Expect the credentials dialog with a generated password. Copy it and close. Expect Ana's card with no phone row, "Available" badge, and "Today: no orders". Expect Total and Available each go up by 1.
9. **T-9 Duplicate email.** Add another technician with the same email. Expect "An account with this email already exists." and the form keeps its values.
10. **T-12 Filters.** Search "heat". Expect only technicians with that specialization. Reload the page → the search stays. Choose a specialization filter → list narrows and page resets to 1. Choose a status filter → list narrows.
11. **T-13 Pagination.** Add technicians until there are 13 total. Expect 12 cards on page 1 in alphabetical order with pagination. Go to page 999 → shows the last page.
12. **T-14 Card layout.** Inspect a card. Expect: name, availability badge (colored dot + text label), up to 3 specialization tags, phone (only if present), email, today line, Schedule and Details buttons.
13. **T-16 Card buttons.** On a card, click Schedule → expect `/calendar?technician=<id>`. Click Details → expect `/team/<id>` with the technician's name as the heading. Open `/team/<random-uuid>` → expect 404.
14. **T-11 Activity log.** Sign in as the administrator. Open Activity. Expect an "Account created" entry by the manager for Ana Novak.
15. **T-5 Admin redirect.** While signed in as the administrator, open `/team`. Expect a redirect to `/admin`.
