# 002 — Administrator dashboard: companies, managers, and activity log

| | |
| --- | --- |
| **Status** | TODO. Backend steps (1–7) can start now. The screens (step 8) wait for the prototype. |
| **Build step** | PRD 12.4, step 2 (Administrator: companies and managers) |
| **Date** | 2026-11-08 |
| **Sources** | `docs/PRD.md` sections 4, 5, 7.1, 12.5, 13 · `docs/DB.md` sections 1, 3.3, 4, 8, 9, 10 · `docs/Tech.md` sections 5.3, 6, 7 · `docs/Design.md` · task 001 |

## Context

Task 001 gave the administrator a sign-in and an empty `/admin` shell. The administrator still cannot do the one job the PRD gives them: manage companies and their managers (ADM-1 to ADM-4). This task turns `/admin` into an informative, uncluttered dashboard for oversight. It covers creating and editing companies, assigning and replacing managers, and an activity log that records who did what, when, and in which company. It also lets a newly created manager complete the first sign-in (AC-3), so the credentials the administrator hands out can be checked end to end.

Current state, checked on 2026-11-08 through the Supabase MCP:

- 5 migrations are applied. There is 1 `auth.users` row and 1 `profiles` row (the administrator), 0 `companies`, and 0 Edge Functions.
- `companies` has only `id`, `name`, `next_order_number`, and `created_at`.
- None of the service-only functions in DB.md 8.6 (`company_create`, `account_create_profile`, ...) exist yet.
- RLS lets the administrator read all companies and every non-technician profile. **It cannot read technicians**, so any count of technicians needs a definer function that returns numbers only.
- `resolveWebAccess` (`apps/web/src/lib/access.ts`) still turns away managers and temporary passwords.

## Decisions from the scoping questions (2026-11-08)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Manager and company | A manager belongs to **exactly one company** (PRD section 4). A company can have several managers. "Assigning" a manager means choosing their company when the account is created. |
| 2 | Changing a company's manager | Add the new manager, then deactivate the old one. History stays. Managers never move between companies. |
| 3 | Company activation and deactivation | **Not in this version.** Companies have no status. |
| 4 | Company data | Required: generated code, name, industry, country, city, address, phone, and email. Optional: working days and working hours. A company can be saved **without a manager**, and the administrator can filter for companies without one. |
| 5 | Company ID | A readable, sequential code such as `CMP-00001`, shown in the list and on the details page, and searchable. The UUID stays internal. |
| 6 | Industry and country | Industry, city, and address are free text. Country is picked from the ISO 3166-1 list, with English names from `Intl.DisplayNames`, so no new library is needed. |
| 7 | Working days and hours | Mon–Sun checkboxes and one start–end time for all selected days. **Informational only**: they never affect scheduling. |
| 8 | Managers in the Add company form | 0 to 3 managers. Each has a full name, an email, and an optional phone. **The system generates the temporary password** and shows it on screen. The administrator hands the credentials over outside Workdeck, and the manager must change the password at first sign-in. |
| 9 | Other administrator actions | **Reset a manager's password (ADM-4)** is included, using a generated password. There is no reactivation. Company deletion (ADM-5) and administrator profile settings (ADM-6) are later tasks. |
| 10 | First manager sign-in | **Included**: the `/change-password` screen and a placeholder `/dashboard` (AC-3). |
| 11 | Role changes | Dropped from the log. Roles never change (PRD section 4). |
| 12 | Manager limit | **At most 3 active managers per company**, enforced by the database. Deactivated managers do not count. |
| 13 | Removing a manager | Removing a manager means deactivating them. There is no hard delete and no reactivation. |
| 14 | Dashboard cards | **Companies** and **Users**. Users counts active managers and technicians, with "X managers · Y technicians" underneath. The administrator is not counted. |
| 15 | Prototype | The team supplies one. Screens are built only after it arrives (PRD 12.3). |

### Follow-up decisions (2026-11-08)

| # | Topic | Decision |
| --- | --- | --- |
| 16 | Employees | **Two separate columns, Managers and Technicians, with no total.** Managers shows the number of active managers and their names, or "No manager". Technicians shows the number of active technicians. The details page shows both numbers. |
| 17 | Company names | **They can repeat.** Companies are told apart by their `CMP-` code. |
| 18 | Editing a manager | **View only.** To correct a manager's details, deactivate them and add a new one. |
| 19 | Managers page | **A separate `/admin/managers` page** with every manager from every company. |
| 20 | Log after a company is deleted | **The entries stay.** The log stores snapshots of the actor, company, and target names, and its foreign keys use `on delete set null`. The ADM-5 task records this next to AC-18. |
| 21 | Change password screen | **New password and confirmation only**, with no current password. The new password has at least 8 characters. |
| 22 | Logged events | Administrator actions: company created and updated, manager added and deactivated, and password reset. **Plus manager sign-ins and manager password changes.** Manager profile changes, such as email, are logged by the profile settings task (MGR-18), which adds that event. |
| 23 | Phone format | **International format**: `+`, the country code, then digits, for example `+38761123456`. Spaces and dashes are removed before saving. This applies to company and manager phones. |

### Defaults chosen in this plan (correct them during review)

| # | Topic | Default |
| --- | --- | --- |
| P-1 | Who sees the log | The system administrator only. |
| P-2 | Generated password | 12 characters with no look-alikes (`0 O o 1 l I`), and at least one lowercase letter, one uppercase letter, and one digit. It is shown once, and never stored or logged. |
| P-3 | Company creation | All or nothing. If any manager account fails, no company and no account is left behind. |
| P-4 | Lists | Newest first. Companies and managers have no pagination at demo scale. The activity log shows 50 entries per page. |
| P-5 | Admin navigation | Dashboard, Managers, and Activity. |

## Scope

**Included**

- **Dashboard (`/admin`):**
  - The Companies and Users cards.
  - The company list: code, name, industry, city and country, Managers (the number of active managers and their names, or a "No manager" tag), Technicians (the number of active technicians), and created date.
  - Search by name or code, and a manager filter (All, With manager, Without manager). Both are kept in the URL.
  - An "Add company" button.
- **Add company dialog:**
  - The company fields from decision 4.
  - An "Add manager" button that adds up to 3 manager blocks, each with a Remove button, and one Save.
  - Afterwards, a **credentials dialog** lists each manager's email and temporary password with Copy buttons.
- **Company details (`/admin/companies/[id]`):**
  - All company data, the number of active managers and of active technicians, and the created date.
  - The manager list, showing active and deactivated managers.
  - The last 10 log entries for the company, with a link to the full log.
  - **Edit company**, a dialog with the same fields. Saving with no changes writes nothing.
  - Manager actions: **Add manager** (disabled at 3 active managers, with a short explanation), **Reset password**, and **Deactivate**. Deactivate asks for confirmation and uses the destructive style.
- **Managers (`/admin/managers`):** every manager with their name, email, phone, company (linked), status, and created date. Search by name or email, a status filter, and the same three actions. Add manager here includes a company picker.
- **Activity (`/admin/activity`):** time, action, who performed it, company, and target, newest first. Filter by company and by action, 50 entries per page. It includes manager sign-ins and manager password changes (decision 22).
- **First manager sign-in:** `/change-password` (new password and confirmation) for any account with a temporary password, and a placeholder `/dashboard` for managers that shows their name, company, Sign out, and "The manager dashboard is coming in a later task."
- **Backend:**
  - One migration.
  - Five Edge Functions: `create-company`, `create-account`, `reset-password`, `deactivate-account`, and `change-password`.
  - The service-only and admin read functions.
  - A trigger on `auth.users` that logs manager sign-ins.
- **Documentation** of the decisions above in the PRD, DB.md, and Tech.md.

**Excluded**

- Company activation and deactivation, and any company status.
- Company deletion (ADM-5), administrator profile settings, and email change (ADM-6).
- Manager reactivation, hard delete, moving a manager to another company, and role changes.
- Editing a manager's details. The administrator only views them (decision 18).
- One manager across several companies.
- Working hours that affect scheduling, and per-day hours.
- A fixed industry list.
- Showing technician rows to the administrator. Only counts are shown.
- Manager features beyond the placeholder, such as technicians, orders, and the dashboard (MGR-*).
- Sending credentials by email or any other channel.
- Live updates on admin pages, log export, and log retention rules.
- Logging manager profile changes, such as email. The profile settings task (MGR-18) adds that event.
- Logging administrator and technician sign-ins, and failed sign-in attempts.
- Anything mobile.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| AD-1 | The Companies card shows the number of companies. The Users card shows active managers plus active technicians, with "X managers · Y technicians". The administrator is not counted. Both match a direct SQL count. |
| AD-2 | Each company row shows its `CMP-xxxxx` code, name, industry, city and country, the number and names of active managers (or "No manager"), the number of active technicians, and the created date in `Europe/Ljubljana`, with the newest first. |
| AD-3 | Search matches part of the name or code, ignoring case. The manager filter (All, With manager, Without manager) combines with search, and both survive a reload. |
| AD-4 | The Add company and Edit dialogs validate before sending. Required fields show a message under the field. Working hours need both start and end, with the end after the start. An invalid form sends no request. |
| AD-5 | A company saved with no managers appears in the list as "No manager", and the Companies card goes up by 1. |
| AD-6 | A company saved with 1 to 3 managers creates the company and every account in one Save. The credentials dialog shows each email and a generated 12-character password once. "Add manager" is disabled after the third block. |
| AD-7 | If any manager email already exists, nothing is created: no company and no account. The message names the email. |
| AD-8 | A company or manager phone must be in international format. `+386 61 123-456` is saved as `+38661123456`, and `061 123 456` shows a message under the field. The database rejects anything else, even through a direct call. Two companies can share a name, and each gets its own code. |
| AD-9 | Editing a company saves only the changed fields and writes one `company_updated` entry that lists them. Saving with no changes writes no entry. |
| AD-10 | A fourth active manager is rejected with `manager_limit_reached`, even through a direct Edge Function call. A deactivated manager frees a place. |
| AD-11 | Reset password shows a new generated password once. The old password stops working, and the manager must change the new one at the next sign-in. |
| AD-12 | A deactivated manager cannot sign in ("This account has been deactivated.") and loses data access on their next request. They stay listed as Deactivated with no actions. |
| AD-13 | Every successful action in AD-5, AD-6, and AD-9 to AD-12 writes one activity entry with the actor, time, company, target, and action. A failed action writes none. |
| AD-14 | `activity_logs` and the admin functions are restricted to the system administrator. A manager reads 0 log rows and gets `not_authorized` from the admin functions through direct API calls. The administrator still cannot read technician profile rows. |
| AD-15 | A new manager who signs in with the generated password lands on `/change-password`, which asks only for the new password and its confirmation. They cannot open any other page until the password is changed. Afterwards they land on `/dashboard`, and the next sign-in with the new password goes straight there (AC-3). |
| AD-16 | Grepping `apps/web` for `SUPABASE_SECRET` and `sb_secret` returns nothing. |
| AD-17 | All text is in English, uses the tokens from `docs/Design.md`, and shows dates in `Europe/Ljubljana`. Destructive actions use the destructive style and explicit wording (Design.md 5.1). |
| AD-18 | Each manager sign-in writes one `signed_in` entry, and a token refresh writes none. Changing the temporary password writes one `password_changed` entry, while an administrator's reset writes `password_reset` only. The administrator's own sign-in writes nothing. |

## Architecture and design decisions

### Data model (one migration)

- **`companies`** gains these columns:
  - `company_number integer generated always as identity unique`, and `company_code text generated always as ('CMP-' || lpad(...))`, following the same pattern as `order_code`.
  - `industry`, `country_code` (checked against `^[A-Z]{2}$`), `city`, `address`, `phone`, and `email`. All are `not null`, with non-empty and maximum-length checks. `phone` is also checked against `^\+[1-9][0-9]{6,14}$` (decision 23).
  - `working_days smallint[]`, holding ISO weekdays 1–7. It is either null, or a non-empty subset of those values.
  - `work_start time` and `work_end time`, which are both null or both set, with `work_end > work_start`.
  - `updated_at`, kept current by the existing `private.set_updated_at` trigger.
  - Names are not unique (decision 17).

  The table has 0 rows, so the new `not null` columns need no default. Check this right before applying. If there are rows, stop and ask.
- **`profiles.phone text`** is a nullable column with the same international format check, used for managers.
- **`activity_action` enum:** `company_created`, `company_updated`, `user_created`, `user_deactivated`, `password_reset`, `password_changed`, and `signed_in`. They are role-neutral, so the manager task logs technician events without changing the enum. `company_updated` stores the changed field names, plus the previous name on a rename.
- **`activity_logs`** is a platform table, so it is an exception to DB.md rule 1. Its columns are:
  - `id` and `action`.
  - `actor_id`, with `actor_name` as a snapshot.
  - `company_id`, with `company_name` as a snapshot.
  - `target_user_id`, with `target_name` and `target_role` as snapshots.
  - `details jsonb`, such as `{"changed_fields": ["city"], "previous_name": "..."}`.
  - `created_at`.

  All foreign keys use `on delete set null` (decision 20). There are indexes on `(created_at desc)`, `(company_id, created_at desc)`, `actor_id`, and `target_user_id`. Grants are revoked first, then `select` goes to `authenticated` and `select, insert` to `service_role`. RLS is enabled with one `activity_logs_select` policy, `(select private.is_system_admin())`, in the same migration.
- **Log writes happen inside the SQL functions,** in the same transaction as the change. A log entry is never missing and never orphaned, and apps never write it. `private.log_activity(...)` fills in the snapshots.
- **Manager sign-ins are logged by the database.** A `security definer` trigger function, `private.log_sign_in()`, runs `after update of last_sign_in_at on auth.users` when the value changes, and logs `signed_in` only when the profile is a manager. Triggers on `auth.users` are allowed (DB.md 2). Auth writes the value, so no client can fake or skip the entry. Open check: Auth changes `last_sign_in_at` on sign-in, not on token refresh.
- **Password changes are logged by the `change-password` Edge Function, not by a trigger.** The existing Auth trigger cannot tell a manager's own change from an administrator's reset, because both arrive through Auth the same way.

### Functions

- **Private helpers** (owner and `service_role` only):
  - `private.assert_system_admin(p_actor_id)`, because `is_system_admin()` reads `auth.uid()`, which is null under the secret key.
  - `private.log_activity(...)`.
- **Service-only functions** (DB.md 8.6), granted to `service_role` only and taking `p_actor_id` from the verified JWT:
  - `account_assert_can_create(p_actor_id, p_role, p_company_id, p_count default 1)` is new. It runs before any Auth user is created. It checks that the caller is an administrator (or a manager in their own company, for the manager task), that the company exists, and the limit of 3.
  - `company_create(p_actor_id, p_name, p_industry, p_country_code, p_city, p_address, p_phone, p_email, p_working_days, p_work_start, p_work_end, p_managers jsonb default '[]') returns uuid` widens the DB.md contract. In one transaction it inserts the company, the manager profiles with `must_change_password = true`, and the log rows.
  - `account_create_profile(..., p_phone default null)` locks the company row with `for update`, counts active managers, raises `manager_limit_reached`, inserts the profile, and logs it.
  - `account_assert_manageable` implements the DB.md rule. Deactivated targets are not manageable.
  - `account_mark_password_temporary` also logs `password_reset`.
  - `account_deactivate` also logs. It is idempotent, so a failed ban can be retried.
  - `account_log_password_changed(p_actor_id)` is new. It logs `password_changed` for the caller's own account.
- **Admin functions callable from the web app** (two layers, DB.md 8.1: a `private` definer and a `public` invoker wrapper, with identity from `private.is_system_admin()`, raising `not_authorized`):
  - `update_company(p_company_id, ...all company fields)` compares the old and new values. If nothing changed, it returns without writing. Otherwise it updates the company and logs `company_updated`.
  - `get_admin_overview()` returns `company_count`, `manager_count`, and `technician_count` (active only).
  - `get_admin_companies(p_company_id default null, p_search default null, p_has_manager boolean default null)` returns the list rows, the manager names, and the counts. Search uses `strpos(lower(...))` over the name and code, so no LIKE escaping is needed.
- **New error codes**, added to DB.md 8.1 and `errors.ts`: `company_not_found`, `manager_limit_reached`, and `invalid_input`. Supabase Auth's `email_exists` and `weak_password` are mapped too.

### Edge Functions (`supabase/functions/`, `withSupabase({ auth: 'user' })`, Tech.md 6.2)

Failures return JSON `{ "code": "..." }`, and `email_exists` also returns the email.

| Function | Steps |
| --- | --- |
| `create-company` | 1. Validate the body (`npm:zod@4`; Zod is already in Tech.md 2.1).<br>2. `account_assert_can_create(actor, 'manager', null, n)`.<br>3. For each manager, generate a password, then `admin.createUser({ email, password, email_confirm: true })`. If one fails, delete the users created so far and return the code.<br>4. `company_create(...)` with the new user IDs. If it fails, delete those users.<br>5. Return `{ company_id, credentials: [{ full_name, email, password }] }`. |
| `create-account` | 1. `account_assert_can_create`.<br>2. `createUser`.<br>3. `account_create_profile`. If it fails, `deleteUser`.<br>4. Return the credentials. |
| `reset-password` | `account_assert_manageable`, then generate a password, then `admin.updateUserById(id, { password })`, then `account_mark_password_temporary`. The order matters because the Auth trigger clears the flag (DB.md 9). Returns the password. |
| `deactivate-account` | `account_deactivate`, then `admin.updateUserById(id, { ban_duration: '876000h' })`. |
| `change-password` | 1. Validate the new password (at least 8 characters).<br>2. `admin.updateUserById(actor, { password })` for the caller's own account. The Auth trigger clears `must_change_password`.<br>3. `account_log_password_changed(actor)`.<br>This replaces `updateUser({ password, current_password })` from DB.md 9 for the first sign-in (decision 21). Profile settings (ADM-6, MGR-18) decide their own flow later. |

Shared code lives in `_shared/`:

- `temp-password.ts`: the P-2 generator, using `crypto.getRandomValues` with rejection sampling. It is pure and has no imports, so Vitest can run it.
- `http.ts`: JSON and error responses.
- `schemas.ts`: input schemas.

### Web app

- **Access** (`src/lib/access.ts`). `resolveWebAccess` checks, in order:
  1. No profile: `not_available`.
  2. Deactivated: `deactivated`.
  3. Technician: `technician`.
  4. Temporary password: allow, with home `/change-password`.
  5. `system_admin`: `/admin`.
  6. `manager`: `/dashboard`.

  In `src/lib/auth.ts`, `requireRole` sends temporary-password accounts to `/change-password`. A new `requirePasswordChange()` guards that page and sends everyone else to their home. The login action and `getSignedInRedirect` already follow `access.home`, so they need no change.
- **Writes** follow Tech.md 7.3:
  - `src/app/(admin)/admin/actions.ts` holds `createCompany`, `updateCompany`, `addManager`, `resetManagerPassword`, and `deactivateManager`.
  - `src/app/(auth)/change-password/actions.ts` holds `changePassword`, which runs `requirePasswordChange`, validates that the two passwords match, calls the `change-password` Edge Function, and redirects to the account's home.

  Each action runs `requireRole`, validates with Zod, calls `rpc` or `functions.invoke`, maps the error code to a message, and calls `revalidatePath`. Actions that create credentials return them to the client once. They are never logged.
- **New helpers in `src/lib/`:**
  - `functions.ts`: `invokeFunction()`, which reads `{ code }` from `FunctionsHttpError.context`. The manager task reuses it.
  - `schemas/company.ts` and `schemas/manager.ts`: Zod schemas shared by the forms and the actions.
  - `countries.ts`: the ISO codes and `countryName()`.
  - `labels.ts`: role, activity action, company field, and weekday labels, typed as `Record` over the generated enums (Tech.md 5.3).
  - `time.ts`: `formatDate` and `formatDateTime` in `Europe/Ljubljana`, using `date-fns` and `@date-fns/tz` (Tech.md 2.1, 11).

  The mobile copies of `labels.ts`, `time.ts`, and `errors.ts` are made when the mobile app is scaffolded.
- **Reads:**
  - Pages are Server Components.
  - The dashboard and details pages use `get_admin_overview` and `get_admin_companies`.
  - The details page reads company fields from `companies` and managers from `profiles` through RLS.
  - The managers page reads `profiles` with `role = 'manager'` joined to `companies`.
  - The activity page selects from `activity_logs` with filters, `range()`, and `count: 'exact'`.
  - Search and filter state lives in `searchParams`.
- **Routes and layout:**
  - `(admin)/admin/layout.tsx` takes the header out of today's `page.tsx` and adds navigation (P-5).
  - The pages are `/admin`, `/admin/companies/[id]`, `/admin/managers`, and `/admin/activity`.
  - `(auth)/change-password` and `(manager)/dashboard` are new.
  - Every page still calls `requireRole` itself (Tech.md 7.2).
- **UI:**
  - Use shadcn/ui (base-nova) components and existing tokens only, with no new tokens.
  - Add `dialog`, `alert-dialog`, `table`, `badge`, `select`, `checkbox`, and `combobox` (for the country picker) as the prototype needs them.
  - "No manager" and "Deactivated" use neutral tags with a label (Design.md 5.2, 9.3).
  - Card values use bold tabular numerals (5.5).

## Prerequisites

1. **Task 001 is closed.** The sign-in, `requireRole`, and sign-out files exist but are uncommitted, and 001 is still TODO.
2. **Backend review (Tech.md T-10):** Amil reviews the migration and the Edge Functions before they are applied or deployed.
3. **Auth settings (DB.md 10):** sign-ups off, Confirm email off, and Secure password change off. This task is the first to exercise `admin.createUser` with sign-ups disabled, which is an open check in Tech.md 15.2.
4. **Environment:** the root `.env.local` (`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) and `apps/web/.env.local` (URL and publishable key). Claude never opens either file.
5. **Prototype** for the dashboard, the Add and Edit company dialogs, the credentials dialog, company details, managers, activity, change password, and the manager placeholder. It is needed before step 8 only.

## Implementation steps

1. **Save this spec** as `apps/web/tasks/002-ADMIN-DASHBOARD.TODO.md`. Done on 2026-11-08.
2. **Record the decisions:**
   - **PRD:**
     - Section 5, "Creating an account": manager passwords are generated by the system and shown once.
     - Section 7.1: new rows ADM-7 to ADM-11 (dashboard cards, search and filter, company details and edit, managers list, activity log).
     - Section 13: decisions A-21 onward, from the two tables above.
   - **DB.md:**
     - 3.3: the new columns.
     - A new subsection for `activity_logs`.
     - 4.1, 4.3, and 4.4: access, grants, and policy.
     - 8.1: the error codes.
     - 5.3: the sign-in trigger.
     - 8.6: the contracts, plus the new admin functions.
     - 9: generated passwords in `create-company`, `create-account`, and `reset-password`, and the new `change-password` function, which replaces `updateUser` for the first sign-in.
     - Rule 1: the exception for `activity_logs`.
   - **Tech.md:**
     - 7.1: the routes.
     - 2.1: note Zod for Edge Function input.
3. **Write the migration** as `supabase/migrations/<YYYYMMDDHHMMSS>_admin_companies_and_activity.sql`. It covers the companies and profiles columns, the code, the `updated_at` trigger, the sign-in trigger, the enum, `activity_logs` with indexes, grants, RLS, and policy, the private helpers, the service-only functions, and the admin functions, each with explicit `revoke` and `grant`. Then, through the Supabase MCP:
   1. After review, confirm that `companies` still has 0 rows.
   2. Run `apply_migration`. Rename the file if the recorded version differs.
   3. Run `get_advisors` for security and performance, and fix what it reports in a new migration.
   4. Run `generate_typescript_types` and write the output to `apps/web/src/lib/database.types.ts`. The mobile app is not scaffolded yet.
4. **Write the Edge Functions:**
   - `_shared/temp-password.ts`, with `temp-password.test.ts` holding 2 tests: alphabet and length, and the character-class guarantee over many runs.
   - `_shared/http.ts` and `_shared/schemas.ts`.
   - The five functions.

   Deploy with `deploy_edge_function`. If the gateway rejects valid user tokens, redeploy with `verify_jwt = false`, because `withSupabase` still verifies them. Record this in Tech.md.
5. **Build the web foundations:**
   1. Run `pnpm --filter web add date-fns@^4 @date-fns/tz@^1.5`.
   2. Update `access.ts`, and `access.test.ts`, which keeps 4 tests: rewrite the administrator and temporary-password case, and change the manager case to `/dashboard`.
   3. Update `auth.ts` and `errors.ts`.
   4. Add `labels.ts`, `time.ts`, `countries.ts`, `functions.ts`, and the `schemas/` files.
   5. Add both `actions.ts` files.
6. **Verify the backend before the screens.** Write `scripts/verify.ts` (see Verification) and run it. Keep it until the final run, then delete it.
7. **Run the static checks:** `pnpm typecheck` and `pnpm lint` pass clean.
8. **Build the screens after the prototype arrives:**
   1. `pnpm --filter web exec shadcn add <components the prototype needs>`.
   2. The admin layout and navigation.
   3. `/admin`: the cards, the company table, the search and filter control, the company form dialog (add and edit, with `useFieldArray` for at most 3 managers), and the credentials dialog.
   4. `/admin/companies/[id]`: details, the manager list and its actions, and recent activity.
   5. `/admin/managers` and `/admin/activity`.
   6. `/change-password` and `/dashboard`.

   Components go in `src/components/admin/`. The activity list component is shared by the details and activity pages.
9. **Run the full verification**, delete `scripts/verify.ts`, and write the end-of-task report in the CLAUDE.md format.

## Verification

1. **Static checks:** run `pnpm typecheck` and `pnpm lint`, and paste the actual output.
2. **Database evidence, through the MCP:**
   - After step 3: the `information_schema.columns` rows for `companies`, `profiles`, and `activity_logs`; the `pg_policies` row for `activity_logs`; and the `get_advisors` output.
   - After the verify run, before cleanup: the `companies`, manager `profiles`, and `activity_logs` rows it created.
3. **`scripts/verify.ts`**, run with `pnpm tsx --env-file=apps/web/.env.local --env-file=.env.local scripts/verify.ts`. It signs in with the publishable key and calls the same RPCs and Edge Functions that the actions call:
   1. `get_admin_overview` returns the baseline counts.
   2. `create-company` with 2 managers returns a `CMP-` code and 2 credentials.
   3. `create-company` with an existing email returns `email_exists`, and the company count is unchanged.
   4. A phone without `+` returns `invalid_input`. A second company with the same name is accepted and gets the next code.
   5. `create-account` brings the company to 3 active managers. A fourth returns `manager_limit_reached`.
   6. `update_company` with a new city writes one log entry with `["city"]`. The same values again write none.
   7. `get_admin_companies` with search by part of the code, and with `p_has_manager` set to true and to false.
   8. As a new manager:
      - The sign-in writes one `signed_in` entry, and `refreshSession()` writes none.
      - The profile shows `must_change_password = true`.
      - `activity_logs` returns 0 rows, and `get_admin_overview` returns `not_authorized`.
      - After `change-password`, the flag is false, one `password_changed` entry exists, and the session still works.
   9. `reset-password`: the old password returns `invalid_credentials`, the new one works, and the flag is true.
   10. `deactivate-account`: sign-in returns `user_banned`, and `create-account` succeeds again because the limit counts active managers only.
   11. Cleanup, using the secret key: delete the created Auth users, log rows, and companies. An MCP query then shows 0 test rows.
4. **Unit tests:** `pnpm vitest run apps/web/src/lib/access.test.ts supabase/functions/_shared/temp-password.test.ts`. This task adds 2 tests and changes 2.
5. **Secret check:** grep `apps/web` for `SUPABASE_SECRET` and `sb_secret`, and expect no matches (AD-16).
6. **Manual QA, on camera** (draft; finalized in the report):
   1. Sign in as the administrator. Expect `/admin` with Companies 0 and Users 0.
   2. Click **Add company** and Save the empty form. Expect messages under the required fields. Enter `061 123 456` as the phone, and expect a message about the international format.
   3. Fill in the company with no manager and Save. Expect `CMP-00001` in the list with "No manager", and Companies 1.
   4. Add a second company with 3 managers. Expect **Add manager** to be disabled after the third. Save, and expect the credentials dialog with 3 passwords and Users "3 managers · 0 technicians".
   5. Search for part of a name or code, then choose **Without manager**. Expect only the matching companies, and the same result after a reload.
   6. Open the second company. Expect all fields, Managers 3, Technicians 0, the created date, and recent activity.
   7. Edit the company's city. Expect the new city, and an activity entry "Company updated · City".
   8. Expect **Add manager** to be disabled, with the explanation about 3 active managers.
   9. Deactivate a manager and confirm. Expect the "Deactivated" tag, and **Add manager** enabled again.
   10. Reset another manager's password. Expect the new password, shown once.
   11. Sign out, then sign in as that manager. Expect `/change-password` with only New password and Confirm password. Open `/admin` and expect to be sent back. Change the password, and expect the `/dashboard` placeholder.
   12. Sign out, then sign in as the deactivated manager. Expect "This account has been deactivated."
   13. As the administrator, open **Activity**. Expect every action above, newest first, including the manager's "Signed in" and "Password changed" entries, and no entry for your own sign-in. Filter by company and by action.
   14. Open **Managers**. Expect all managers with their companies. Filter to Deactivated.

## Known limitations after this task

- The company and manager lists have no pagination, which is fine at demo scale.
- A failed creation can leave a gap in `CMP-` codes, because identity values are not reused.
- If deleting an Auth user fails after a failed creation, an Auth user with no profile remains. It cannot sign in to anything (`not_available`), and the function's error says so.
- A lost temporary password cannot be shown again. The administrator resets it.
- If the ban fails after `account_deactivate`, data access is already blocked. Retrying the deactivation applies the ban.
- Technician counts stay 0 until the manager task adds technicians.
- Log rows keep name snapshots after a later company deletion (decision 20). The ADM-5 task records this next to AC-18.
- A password changed directly through the Auth API, outside the app, still clears the temporary flag but writes no `password_changed` entry.
- Manager profile changes, such as email, are not logged until the profile settings task (MGR-18).
- Sign-in logging relies on Auth changing `last_sign_in_at` only on sign-in. This is an open check, verified in step 6.
- Edge Function code is not covered by `pnpm typecheck` or `pnpm lint`. Type errors show up at deployment.

## Manual QA

Review on 2026-11-09. No acceptance criterion failed. AD-9, AD-10, AD-13, AD-14, AD-16, and AD-18 passed on live evidence. For the other criteria the backend part was verified, and the steps below cover what only a person at the screen can confirm.

**Starting state at review time.** There are 2 companies: Telemach (`CMP-00005`, 1 active manager) and Mercator (`CMP-00009`, 3 active managers). There are 4 active managers and 0 technicians. The log has 50 entries, and 38 of them are left over from earlier verify runs ("Verify Co …" and "Verify UI …", for companies that no longer exist). Codes are never reused, and this review used `CMP-00010` to `CMP-00012`, so new companies get `CMP-00013` or higher. If the data has changed since, use your own starting numbers and check the changes instead.

1. Sign in as the administrator. Expect `/admin` with the navigation Dashboard, Managers, and Activity, the **Companies** card at 2, and the **Users** card at 4 with "4 managers · 0 technicians" underneath. *(AD-1)*
2. Look at the company list. Expect Mercator above Telemach, because the newest is first. Each row shows the name with its `CMP-` code underneath, the industry, the city with the full country name, the managers' names with "3 active managers" or "1 active manager", Technicians 0, and the created date: "9 Nov 2026" for Mercator and "8 Nov 2026" for Telemach. *(AD-2, AD-17)*
3. Open DevTools on the Network tab. Click **Add company**, then **Create company** with the form empty. Expect a message under Company name, Industry, Country, City, Address, Phone, and Email. The dialog stays open, and no new request appears in the Network tab. *(AD-4)*
4. In the same dialog, enter `061 123 456` as the phone and click **Create company**. Expect "Use the international format, for example +38640123456." under Phone. Enter Start `18:00` with End empty, and expect "Enter an end time." Enter End `08:00`, and expect "The end time must be after the start time." No request is sent. *(AD-4, AD-8)*
5. Fill in a valid company with no manager: name `QA Alpha`, any industry, country Slovenia, city Ljubljana, any address, phone `+386 61 123-456`, any email, Mon–Fri, `08:00`–`16:00`. Click **Create company**. Expect the dialog to close with no credentials dialog, a new top row "QA Alpha" with a new `CMP-` code and a "No manager" tag, and Companies at 3. *(AD-5, AD-1)*
6. Click **Details** on QA Alpha. Expect Phone "+38661123456", Working days "Mon–Fri", and Working hours "08:00–16:00". *(AD-8)*
7. Back on `/admin`, add another company named `QA Alpha` and click **Add manager** three times. After the third click, expect **Add manager** to be disabled, with "A company can have at most 3 managers." and "3 of 3". Fill in the managers with the emails `qa-m1@example.com`, `qa-m2@example.com`, and `qa-m3@example.com`, and click **Create company**. Expect the "Company created" dialog with 3 blocks, each showing the email and a 12-character temporary password. Click a **Copy** button, and expect it to show "Copied". Save the three passwords somewhere. Click outside the dialog, and expect it to stay open. Click **Done**. Expect two "QA Alpha" rows with different codes, and Users at 7 with "7 managers · 0 technicians". *(AD-6, AD-8, AD-1)*
8. Click **Add company** again. Add a manager with the email `qa-x1@example.com` and a second manager with `qa-m1@example.com`, fill in the rest, and click **Create company**. Expect the alert "An account with the email qa-m1@example.com already exists." and the same message under the second manager's Email field. Click Cancel. Expect Companies still at 3. On **Managers**, expect no `qa-x1` manager. *(AD-7)*
9. On `/admin`, type `qa alpha` in lower case in the search. Expect only the two QA Alpha rows. Replace it with the last digits of the second QA Alpha's code, and expect only that company. Clear the search, type `qa alpha` again, and choose Manager → **Without a manager**. Expect only the first QA Alpha. Reload the page, and expect the same search text, the same filter, and the same row. Click **Clear filters**. *(AD-3)*
10. Open the second QA Alpha. Expect every company field, Active managers 3 "of 3", Active technicians 0, the created date, the three managers marked Active, and Recent activity with "Company created" and 3 "Account created" entries. Expect **Add manager** to be disabled, with the text "This company has 3 active managers, the most allowed. Deactivate one to add another." *(AD-10, AD-2)*
11. Click **Edit company**, change City to `Maribor`, and click **Save changes**. Expect the city to show Maribor, and Recent activity to show "Company updated" with "Changed: City" at the top. Click **Edit company** again and save without changing anything. Expect the dialog to close and no new activity entry. *(AD-9)*
12. Open **Managers** and click **Add manager**. In the company picker, expect Mercator and the second QA Alpha to be disabled and marked "(3 managers)". Close the dialog. *(AD-10)*
13. On the second QA Alpha's page, click **Reset password** for `qa-m2` and confirm. Expect a "New temporary password" dialog with a 12-character password. Save it and click **Done**. Expect the password not to be shown anywhere again. *(AD-11)*
14. Click **Deactivate** for `qa-m1`. Expect a confirmation dialog titled "Deactivate … ?" that says the manager can no longer sign in and that this cannot be undone, with a red **Deactivate manager** button. Confirm. Expect `qa-m1` to show a "Deactivated" tag and no action buttons, Active managers 2, **Add manager** enabled again, and the Users card at "6 managers · 0 technicians" on `/admin`. *(AD-12, AD-10, AD-17)*
15. Sign out. Sign in as `qa-m2` with the password from step 13. Expect `/change-password` with only "New password" and "Confirm new password", and no current password field. Type `/admin`, then `/dashboard`, then `/admin/managers`, then `/` in the address bar. Expect each one to return to `/change-password`. *(AD-15, AD-11)*
16. On `/change-password`, enter two different passwords, and expect "The passwords do not match." Enter 7 characters, and expect "Use at least 8 characters." Enter the temporary password as the new one, and expect "Choose a password that is different from your temporary password." Enter a valid new password twice and save. Expect `/dashboard` with "Welcome, <name>", the company name and code, **Sign out**, and "The manager dashboard is coming in a later task." *(AD-15)*
17. Sign out. Sign in as `qa-m2` with the temporary password from step 13, and expect "Incorrect email or password." Sign in with the new password, and expect to go straight to `/dashboard`. Sign out. *(AD-15, AD-11)*
18. Sign in as `qa-m1` with its password from step 7. Expect "This account has been deactivated." and to stay on `/login`. *(AD-12)*
19. In a private window, sign in as `qa-m3` with its password from step 7, change the password, and land on `/dashboard`. In the administrator's window, deactivate `qa-m3`. Back in the private window, reload `/dashboard`. Expect `/login` with "This account has been deactivated." *(AD-12)*
20. As the administrator, open **Activity**. Expect the newest entries first, with times such as "Today, 14:05" in Ljubljana time. Expect these entries from the steps above: Company created ×2, Account created ×3, Company updated "Changed: City", Password reset for `qa-m2`, Account deactivated for `qa-m1` and `qa-m3`, Signed in and Password changed for `qa-m2` and `qa-m3`, and one more Signed in for `qa-m2` from step 17. Expect no entry for the administrator's own sign-in, and none from the failed attempts in steps 3, 4, 8, 17, and 18. *(AD-13, AD-18, AD-17)*
21. On **Activity**, choose Company → the second QA Alpha, and expect only its entries. Choose Action → **Signed in**, and expect only sign-ins. Clear both filters. With more than 50 entries, expect page links, 50 entries on page 1, and the rest on page 2. Change a filter while on page 2, and expect to return to page 1. *(Activity, P-4)*
22. Open **Managers**. Expect every manager with a link to their company. Search `qa-m`, then choose Status → **Deactivated**. Expect `qa-m1` and `qa-m3` with a "Deactivated" tag and no actions. *(Managers, AD-12)*
23. Throughout the steps, expect all text in English, dates such as "9 Nov 2026", 24-hour times, neutral grey tags for "No manager" and "Deactivated", and red buttons with explicit wording for destructive actions only. *(AD-17)*
