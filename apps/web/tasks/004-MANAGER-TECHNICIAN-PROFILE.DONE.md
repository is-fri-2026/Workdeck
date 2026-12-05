# 004 — Manager: technician profile

| | |
| --- | --- |
| **Status** | TODO. Ready to implement. |
| **Build step** | PRD 12.4, step 3 (Manager: technicians and work orders) |
| **Date** | 2026-11-10 |
| **Sources** | `docs/PRD.md` §5, §6, §8, MGR-4, MGR-7, MGR-12, MGR-13, A-14, A-16, A-17, AC-12, AC-17 · `docs/DB.md` §8.1, §8.2, §8.5, §8.6, §9 · `docs/Tech.md` §2.2, §7.1, §7.3, §11 · `docs/Design.md` §2, §5 |

## Context

On `/team`, the **Details** button on a technician card opens `/team/[id]`. Right now that page shows only the technician's full name. This task turns it into a full profile with:

- the technician's details and live state
- four stat cards
- the 5 most recent orders, plus a filterable page with all of their orders
- two weekly charts
- an **Assign work order** form in a right-side sheet
- account actions at the bottom: password and deactivation

Current state, checked on 2026-11-10 through the Supabase MCP:

- **No work-order write functions exist.** `create_work_order` and `get_schedule_conflicts` are only contracts in DB.md. The 7 orders in the database were entered by hand.
- **Technicians cannot be managed yet.** `account_assert_manageable` and `account_deactivate` accept only administrator → manager.
- **The Edge Functions do not know `open_orders_exist`.** `_shared/http.ts` `DATABASE_CODES` would map it to `unexpected`.
- **The web app has no chart library.** Tech.md §2.2 rules one out.
- **Missing UI components.** `components/ui` has no `sheet` or `chart`. `combobox` already supports chips, so it can be a multi-select.
- **Status and priority tokens already exist** in `globals.css`.

## Decisions (20 scoping questions, 2026-11-10)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Order creation | **Built in this task:** `create_work_order` and `get_schedule_conflicts` per DB.md, with a reusable form that `/orders` (MGR-4) uses later. |
| 2 | "Delete technician" | **Deactivate**, as PRD §5, A-14 and AC-17 require. History and statistics stay. It is blocked while the technician has open orders. |
| 3 | New password | **Always allowed** (PRD §5, MGR-13). The label is **Generate new password** while `must_change_password = true`, and **Reset password** otherwise. |
| 4 | Success rate | **Dropped.** The 4th card is **Work hours this month** (PRD §8 Work hours). |
| 5 | Today's orders | Orders with an appointment today (Ljubljana), not `cancelled`, with the detail "N in progress". This is the same rule as the team card. |
| 6 | Average time per order | PRD §8 Technician average: mean `work_seconds` over `completed` orders that this technician finished this calendar month. |
| 7 | Chart library | **shadcn/ui Chart (Recharts)**, recorded in Tech.md §2.2. |
| 8, 10 | Charts | Two bar charts, Mon–Sun: **Work hours per day** and **Completed orders per day**, grouped by the technician's `finished_at` day (A-17). |
| 9 | Week | The current week, with Previous, Next and This week controls. It is kept in the URL as `?week=YYYY-MM-DD` (the Monday). |
| 11 | Clicking an order row | Does nothing until MGR-6 exists. Rows are not links. |
| 12 | All-orders route | `/team/[id]/orders`, with "Back to profile". |
| 13 | Filters | Search (order ID, job title, client name), Status, Priority, Category, and appointment date from–to. All live in the URL, with pagination. |
| 14 | Form container | A shadcn **Sheet** that opens from the right and fills the width on mobile. |
| 15 | Order fields | **PRD §6.1 only**, with the required fields from A-16. No schema change. |
| 16 | Technicians on the order | This technician is preselected. The manager can add more active technicians or remove them. |
| 17 | Appointment input | Native `date` and `time` (24 h) inputs. Duration is a Select from 15 min to 8 h in 15-minute steps. |
| 18 | Overlap warning | Included in the form (MGR-7, AC-12). It does not block **Create order**. |
| 19 | Profile header | Email, phone, specializations, availability plus the current order, sign-in status, and member since. |
| 20 | Verification data | `verify.ts` creates one real order titled **Verify order**. It stays, because orders cannot be deleted. |

**Defaults chosen during planning, accepted with the spec:**

- **Recent orders:** the 5 most recently *assigned* (`assigned_at desc`), so a newly created order shows at the top. The all-orders page sorts by appointment, newest first.
- **Contact number:** required free text using phone characters only (digits, spaces, `+ - / ( )`), with 6–15 digits. It is not forced into the A-26 international format, because A-26 covers company and manager phones only.
- **Order-assigned notification:** title "New work order", body `WO-00008 · <job title> · 12 Nov, 09:00` in Ljubljana time.
- **After deactivation:** redirect to `/team`. The profile then returns 404, as it already does for deactivated technicians.
- **After creating an order:** the sheet shows a success state ("WO-00008 created") with Close and Create another.
- **Live updates:** none on this page. Realtime (Tech.md §7.4) comes with the notifications task. Server Actions revalidate the page.
- **No technicians left on the order:** allowed, because A-16 makes technicians optional. The order is then `new` and does not appear on this profile, and the success state says so.
- **Appointment in the past:** allowed. The PRD sets no limit, and a manager may record work after the fact (A-13).
- **Chart weeks:** Next is disabled at the current week, because future weeks cannot have worked hours or completed orders.
- **Form defaults:** priority Normal, duration 1 h, date today. Category and start time are left empty.
- **Input limits:** job title and client name up to 120 characters, address 200, description 2,000, and at most 20 checklist items of up to 200 characters each.

## Scope

**Included**

- Migration: `create_work_order`, `get_schedule_conflicts`, three technician read functions, and technician support in `account_assert_manageable` and `account_deactivate`.
- `_shared/http.ts`: add `open_orders_exist` (409). Redeploy `reset-password` and `deactivate-account`.
- Rewrite `/team/[id]`: header, info card, 4 stats, recent orders, charts, and account actions.
- New `/team/[id]/orders`: filters, table, pagination.
- The Create work order sheet, with overlap warning and checklist editor.
- Docs: PRD §13 decisions, Tech.md §2.2 and §7.1, DB.md §8.2, §8.5 and §8.6.

**Excluded**

- Order details page (MGR-6), editing, cancelling and reassigning orders (MGR-8 to MGR-11), and the general `/orders` list (MGR-5).
- Editing technician details (name, phone, specializations). The PRD has no requirement for it.
- Realtime refresh, notification center UI, the calendar, the mobile app.
- Hard delete of technicians and reactivation.
- A success-rate metric or any other percentage score.

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| P-1 | `/team/[id]` for an active technician of the manager's company shows name, avatar, availability badge, sign-in status ("Waiting for first sign-in" or "Active"), "Member since <date>", email, phone, and specialization tags. When the technician is `working` or `on_break` on an order, it shows that order's ID and job title. |
| P-2 | A technician of another company, a deactivated technician, a manager ID, or an unknown ID returns 404 (AC-1). |
| P-3 | The stat cards show: Today's orders (with "N in progress"), Completed this month, Work hours this month (`12 h 30 min`), and Average time per order (`2 h 15 min`, or `—` with no completed orders). Values match the definitions in decisions 4–6, and the month runs in Europe/Ljubljana. |
| P-4 | Recent orders lists at most 5 rows, most recently assigned first. Each row shows the order ID, job title, client, appointment (date, `HH:mm`, duration), status, priority, category, and the technician's confirmation and work-state badges (Design.md §5.7). Empty state: "No work orders yet." **View all orders** opens `/team/[id]/orders`. |
| P-5 | `/team/[id]/orders` lists all of the technician's orders, newest appointment first, 20 per page. Search, Status, Priority, Category and the From/To dates filter the list together. Filters survive a reload, and changing a filter resets the page. |
| P-6 | Two bar charts show Mon–Sun work hours and completed orders for the selected week. Previous and Next change `?week=`, and This week resets it. Week totals appear in the chart headers. Bars use one brand-blue accent, and today is highlighted (Design.md §5.5). |
| P-7 | **Assign work order** (top right) opens the sheet with this technician preselected. Required fields follow A-16, and errors appear under each field. On submit, an order is created with status `waiting`, technicians `pending`, the checklist in the entered order, and an `order_assigned` notification for each technician. The sheet shows the new order code. |
| P-8 | When a selected technician has an accepted, open order that overlaps the appointment, a Waiting-colored warning names the conflicting orders and times. **Create order** stays enabled (MGR-7, AC-12). |
| P-9 | **Generate new password** or **Reset password** asks for confirmation, then shows the new 12-character password once in the credentials dialog. Afterwards `must_change_password = true`, and the profile shows "Waiting for first sign-in". |
| P-10 | **Deactivate technician** asks for confirmation. With open orders it shows "This technician has open work orders. Reassign or finish them first." and changes nothing (AC-17). Otherwise it sets `deactivated_at`, bans the user, logs `user_deactivated`, and redirects to `/team`. |
| P-11 | A manager cannot reset or deactivate a technician of another company, a manager, or an administrator (`not_authorized`). An administrator still manages managers as before. |
| P-12 | No new table is created. `get_advisors` (security and performance) shows no new warnings for the new functions. |

## Architecture and design decisions

**Database** — one migration: `supabase/migrations/<ts>_technician_profile.sql`.

- **`private.create_work_order` plus a `public` invoker wrapper**, following the steps in DB.md §8.1:
  1. Identity: `managed_company_id()` must be non-null, otherwise `not_authorized`. The actor is `auth.uid()`.
  2. Trim the text fields and validate `p_estimated_minutes` from 15 to 480 (`invalid_input`).
  3. Lock `companies` `for update`, take `next_order_number`, and increment it.
  4. Insert the order, with `scheduled_end = start + minutes` and `created_by = actor`.
  5. Validate the deduplicated technician IDs: each must be an active technician of the same company, otherwise `invalid_technician`. Insert them as `pending`.
  6. Insert the non-empty checklist labels, with `position` from their order.
  7. Call `refresh_order_status`, then `private.notify(..., 'order_assigned', ...)`.

  Constraint violations map to `invalid_input`. `EXECUTE` goes to `authenticated` only.
- **`public.get_schedule_conflicts`:** exactly the DB.md §8.5 contract (security invoker).
- **New read functions** (security invoker, DB.md §8.5 pattern). Each one returns nothing when `managed_company_id()` is null, and the technician must belong to that company.
  - `get_technician_stats(p_technician_id, p_day_from, p_day_to, p_month_from, p_month_to)` returns `today_orders`, `today_in_progress`, `month_completed`, `month_work_seconds`, `month_average_work_seconds`. The semantics mirror `get_my_statistics`.
  - `get_technician_daily_activity(p_technician_id, p_from, p_to)` returns `day date`, `completed_orders`, `work_seconds`, grouped by `ot.finished_at` in `private.app_timezone()`.
  - `get_technician_orders(p_technician_id, p_search, p_status, p_priority, p_category, p_from, p_to, p_sort 'assigned'|'appointment', p_limit, p_offset)` returns the order columns, plus `confirmation`, `work_state`, `assigned_at`, `total_count`. Search uses `strpos` on lower case, like `get_team_technicians`.
- **`create or replace` on `account_assert_manageable` and `account_deactivate`** (same signatures, so the grants are kept):
  - An administrator still manages active managers.
  - An active manager manages active technicians of their own company.
  - `account_deactivate` raises `open_orders_exist` when the technician has a non-`finished` row on a `waiting`, `scheduled` or `in_progress` order (DB.md §8.6).
  - `account_mark_password_temporary` already calls the assert, so it needs no change.

**Edge Functions:** add `open_orders_exist` to `DATABASE_CODES` and `STATUS` (409) in `supabase/functions/_shared/http.ts`. Update the header comments of `reset-password` and `deactivate-account`, and redeploy both with `deploy_edge_function`. The logic does not change.

**Web, data flow** (Tech.md §7.3, T-3): Server Components read, and Server Actions write in the order `requireRole` → Zod → `rpc` or `invokeFunction` → `errors.ts` → `revalidatePath`.

- `src/app/(manager)/orders/actions.ts` (new): `createWorkOrder(values)` and `checkScheduleConflicts({ technicianIds, date, time, minutes })`.
- `src/app/(manager)/team/actions.ts`: add `resetTechnicianPassword(id)` and `deactivateTechnician(id)`. The second calls `redirect('/team')` on success.

**Web, files.** Reuse first, then add.

| File | Change |
| --- | --- |
| `src/app/(manager)/team/[id]/page.tsx` | Rewrite. Parallel reads: profile, availability, current order, stats, recent orders (`p_sort 'assigned'`, limit 5), weekly activity, and the active technicians for the picker. |
| `src/app/(manager)/team/[id]/orders/page.tsx` | New. Parses the URL filters (`q`, `status`, `priority`, `category`, `from`, `to`, `page`). |
| `src/components/admin/confirm-action.tsx` | **Extract** `ConfirmAction` from `manager-actions.tsx` and reuse it there. |
| `src/components/admin/stat-card.tsx` | `value: number \| string`, plus 4 icons: ClipboardList, CircleCheck, Clock, Timer. |
| `src/components/admin/list-filters.tsx` | Add an optional `dates` config (From and To `date` inputs), so the orders filters reuse it. |
| `src/components/ui/sheet.tsx`, `chart.tsx` | `pnpm --filter web exec shadcn add sheet chart`. This adds `recharts`. |
| `src/components/manager/order-badges.tsx` | `OrderStatusBadge`, `PriorityBadge` (with icon), `CategoryBadge`, `ConfirmationBadge`, `WorkStateBadge`. They use the existing `--color-status-*` and `--color-priority-*` tokens. Category tokens are added from Design.md §2.4 only if missing. |
| `src/components/manager/technician-profile-header.tsx` | Header plus info card (P-1). Reuses `UserAvatar`, `AvailabilityBadge`, `Badge`, `AccountStatusTag` style. |
| `src/components/manager/technician-stats.tsx` | The 4 `StatCard`s. |
| `src/components/manager/technician-orders-table.tsx` | `ui/table`. Has a `compact` variant for the profile. |
| `src/components/manager/weekly-activity-charts.tsx` + `week-navigator.tsx` | Client charts (ChartContainer and BarChart), and links for the weeks. |
| `src/components/manager/create-order-sheet.tsx` | Sheet, React Hook Form and Zod. Includes `technician-picker.tsx` (Combobox chips), `checklist-input.tsx` (add, remove and order rows, at most 20), and `schedule-conflict-alert.tsx` (calls `checkScheduleConflicts` 400 ms after the date, time, duration or technicians change). |
| `src/components/manager/technician-account-actions.tsx` | Password and Deactivate, using `ConfirmAction` and `CredentialsDialog` (`accountNoun="technician"`). |
| `src/lib/schemas/work-order.ts` | Form schema and `toCreateOrderArgs`. |
| `src/lib/time.ts` | `monthRange`, `weekRange`, `parseWeekParam`, `weekDays`, `zonedDateTimeToIso(date, time)`, `formatDuration(seconds)`, `formatTime`. All of them pass the zone (Tech.md §11). |
| `src/lib/labels.ts` | Records over the enums for order status, priority, category, confirmation and work state, plus the duration options. |
| `src/lib/errors.ts` | Add `open_orders_exist`, `invalid_technician`, `order_not_found`. Make the `ban_failed` message role-neutral. |
| `src/lib/database.types.ts` | Regenerate. The mobile app is not scaffolded, so there is no second copy. |

## Prerequisites

1. **Task 003 is finished.** Confirmed by the user on 2026-11-10. One leftover is handled in step 3: the local file `20261109120000_manager_technicians.sql` does not match the 4 applied versions (`20261109152716`…`20261109153049`), as Tech.md §6.1 requires.
2. **Manager credentials for `verify.ts`:** `VERIFY_MANAGER_EMAIL` and `VERIFY_MANAGER_PASSWORD` are in the root `.env.local`, added by the user on 2026-11-10. Claude never opens that file.
3. **Next decision numbers:** PRD §13 ends at A-30, and task 003 uses A-31 and A-32. The new decisions start after the last one recorded when 003 merges.

## Implementation steps

1. Save this spec as `apps/web/tasks/004-MANAGER-TECHNICIAN-PROFILE.TODO.md`. Done on 2026-11-10.
2. **Docs first:**
   - PRD §13: new decisions for the stat definitions, no success rate, the charts and week, the password label rule, recent-orders sorting, and the contact number format.
   - Tech.md §2.2: add a Charts row (`recharts` through shadcn Chart) and remove "The web app has no chart library…". Tech.md §7.1: add the `/team`, `/team/[id]` and `/team/[id]/orders` routes and their URL params.
   - DB.md: §8.2 notification text, §8.5 the 3 new read functions, §8.6 the manager → technician rules.
3. **Migration:**
   0. Split `20261109120000_manager_technicians.sql` into 4 files named after the applied versions, with the SQL taken from `supabase_migrations.schema_migrations.statements`. Nothing is reapplied.
   1. Write `supabase/migrations/<ts>_technician_profile.sql`.
   2. Apply it with `apply_migration`.
   3. Rename the file if `list_migrations` records a different version.
   4. Run `get_advisors` for security and performance, and fix what it reports.
   5. Run `generate_typescript_types` and write the output to `apps/web/src/lib/database.types.ts`.
4. **Edge Functions:** update `_shared/http.ts`, then redeploy `reset-password` and `deactivate-account`.
5. **Lib:**
   1. Add the `time.ts` helpers, plus at most 4 tests in `time.test.ts`:
      - `zonedDateTimeToIso` across the 2026-10-25 DST change
      - a `weekRange` that contains the DST change
      - `monthRange` for October 2026
      - `formatDuration`
   2. Update `labels.ts` and `errors.ts`.
   3. Add `schemas/work-order.ts`.
6. **Shared components:**
   1. Run `shadcn add sheet chart`.
   2. Extract `ConfirmAction`.
   3. Extend `StatCard` and `ListFilters`.
   4. Add `order-badges.tsx`.
7. **Server Actions:** add `orders/actions.ts` and extend `team/actions.ts`.
8. **Profile page:** header, stats, recent orders, charts with the week navigator, the sheet, and account actions.
9. **All-orders page:** `/team/[id]/orders`.
10. Verify, then write the end-of-task report in the CLAUDE.md format.

## Verification

1. **Static checks:** `pnpm typecheck` and `pnpm lint`, both clean, with the output pasted.
2. **Database rows (MCP):**
   - After the migration, `list_migrations` and `get_advisors`.
   - After `verify.ts`:
     - the `Verify order` row from `work_orders`
     - its `order_technicians` row (`pending`)
     - its `order_checklist_items`
     - its `notifications` row
     - `companies.next_order_number` incremented
3. **`scripts/verify.ts`**, run with `pnpm tsx --env-file=.env.local scripts/verify.ts`. It uses the publishable key and signs in as the manager. The output is pasted, then the file is deleted.
   1. `get_technician_stats`, `get_technician_daily_activity` and `get_technician_orders` for Amilko. Compare them with the hand-entered orders: WO-00001 completed with 3600 s, and 5 non-cancelled orders on 10 Nov.
   2. `get_schedule_conflicts` for Amilko at 2026-11-11 07:00–08:00. Expect WO-00007.
   3. `create_work_order` titled "Verify order" for Amilko, with 2 checklist items. Expect a UUID and status `waiting`.
   4. `create_work_order` with a technician ID from the other company. Expect `invalid_technician`.
   5. The `deactivate-account` Edge Function on Amilko, who has open orders. Expect `open_orders_exist`, and no change.
   6. The `reset-password` Edge Function on the other company's technician, and on a manager. Expect `not_authorized` both times.
   7. `get_technician_stats` for the other company's technician. Expect no rows (AC-1).

   The real password reset and the real deactivation are destructive, so they are manual QA steps on a throwaway technician.
4. **Unit tests:** `pnpm vitest run apps/web/src/lib/time.test.ts`.
5. **Manual QA (on camera), drafted in the end-of-task report:**
   1. Open Team, then Details, and check the header and stats.
   2. Open View all orders and use each filter, then reload.
   3. Step through Previous, Next and This week in the charts.
   4. Assign a work order that overlaps an existing one: you see the warning, Create still works, and the order shows first under Recent orders.
   5. Add a throwaway technician, Generate new password, and see the credentials.
   6. Deactivate Amilko: you see the open-orders message.
   7. Deactivate the throwaway technician: you land on `/team`, and the old profile URL returns 404.

## Known limitations

- A technician with open orders cannot be deactivated until order editing or cancelling (MGR-8 and MGR-9) exists, because nothing can reassign the orders yet.
- Order rows are not clickable until MGR-6.
- The page does not refresh live, so availability and stats update on navigation or reload.
- Notifications are created, but the manager notification center and push delivery are separate tasks.

## Manual QA

Review of 2026-11-10. Sign in as the manager **Erik Cojz** (company `4a50b55f…`). The expected values come from the live database on 2026-11-10 and are for **Amilko Tabakovic**. "Today" is Tuesday 10 Nov 2026 in Ljubljana, so the "Today's orders" numbers only match on that day. Orders cannot be deleted, so steps 12 and 13 leave permanent rows.

1. **Profile header (P-1).** Open **Team**, then **Details** on Amilko Tabakovic. Expect: name, avatar, availability badge, "Active" under Sign-in (he has signed in), "Member since 10 Nov 2026", email, phone and specialization tags. There is no "Now on …" line, because he is not working. Open Tomaž Horvat. Expect "Now on WO-00003 · Redni pregled hladilnih vitrin" and a Working availability badge.
2. **404 cases (P-2).** Open each of these URLs. Expect the 404 page every time.
   - `/team/35ad4ca2-165c-47f6-b450-579bd6640a9a` (manager of the other company)
   - `/team/dc8a16ab-3484-468d-9394-40eca63fd694` (your own manager ID)
   - `/team/b0eab261-b6a9-4e2b-ad1d-6c21162820dc` (deactivated manager)
   - `/team/00000000-0000-4000-8000-000000000001` (unknown ID)
   - `/team/abc` (not an ID)

   Repeat with `/orders` added to the end of each URL.
3. **Stat cards (P-3).** On Amilko's profile expect **Today's orders 4** with "1 in progress" (WO-00001 to WO-00004; the cancelled WO-00005 is not counted), **Completed this month 1**, **Work hours this month 1 h** and **Average time per order 1 h**. Open Marko Novak, who has no orders. Expect 0 with "0 in progress", 0, "0 min", and "—" for the average.
4. **Recent orders (P-4).** On Amilko's profile expect exactly 5 rows in this order: WO-00009, WO-00008, WO-00007, WO-00005, WO-00004. Each row shows the order ID, job title, client name, date, `HH:mm` with duration (for example `21:31 · 1 h`), and the Status, Priority and Category badges. It also shows a confirmation badge (Pending or Accepted) and a work-state badge. Rows do nothing when clicked. On Marko Novak expect "No work orders yet."
5. **All orders and filters (P-5).** Click **View all orders**. Expect `/team/<id>/orders`, a "Back to profile" button, and 8 rows in this order: WO-00008, 00009, 00007, 00005, 00004, 00003, 00002, 00001, with no pagination. Then try each filter, and reload the page after each one:
   - Search `klima`: only WO-00001.
   - Search `wo-00007`: only WO-00007.
   - Status Cancelled: only WO-00005.
   - From 11 Nov 2026 and To 11 Nov 2026: WO-00009 and WO-00007.
   - From 12 Nov 2026: WO-00008.
   - Priority and Category: pick a value and expect a matching list, or "No work orders match these filters." with a **Clear filters** button that restores all 8.

   Each filter must appear in the URL and survive the reload. Pagination (20 per page) cannot be seen with 8 orders, so it stays unchecked unless you add more.
6. **Weekly charts (P-6).** On the profile scroll to Weekly activity. Expect the label "9 – 15 Nov 2026", **Next** and **This week** disabled, and two bar charts. In **Work hours per day** the Tuesday bar is 1 h and the header says "1 h this week". In **Completed orders per day** the Tuesday bar is 1 and the header says "1 order this week". The Tuesday bar is full blue and the others are faded. Hover it to see "Tuesday, 10 Nov" and "1 h". Click **Previous**. Expect `?week=2026-11-02`, the label "2 – 8 Nov 2026", the empty messages, totals of "0 min" and "0 orders", and **Next** and **This week** enabled. Click **Next**, **Previous**, then **This week**: each lands on the right week, and **This week** removes the parameter. Type `?week=2026-12-07` by hand and expect the current week. Type `?week=garbage` and expect the current week.
7. **Open the sheet (P-7).** Click **Assign work order** at the top right. Expect a sheet from the right (full width at phone width) with Amilko already a chip under Technicians, priority Normal, duration 1 h and today's date.
8. **Required fields (P-7).** Click **Create order** with the form empty. Expect an error under each of Job title, Category, Client name, Address, Contact number and Start time, and none under Description, Technicians or Checklist. Enter `abc` as the contact number and expect "Use digits, spaces, and + - / ( ) only." Enter `123` and expect "Enter 6 to 15 digits."
9. **Time input (P-7).** Check that the start time takes 24-hour input such as `14:30`. This is a native browser input, so AM/PM depends on the browser language. Note it if you see AM/PM.
10. **Duration, picker, checklist (P-7).** Open the duration Select and expect 15 min to 8 h in 15-minute steps. In Technicians remove Amilko, then add Marko Novak and Tomaž Horvat. Expect only active technicians in the list. In Checklist add 3 items, move one up and one down, remove one, and leave one row empty. Add rows until the limit and expect "Add item" to turn off at 20.
11. **Overlap warning (P-8).** Set the date to 11 Nov 2026, the start to 08:30 and the duration to 1 h, with Amilko selected. About half a second later expect an amber warning like "Amilko Tabakovic already has WO-00007 (Jutrišnji servis) on 11 Nov 2026, 08:00–09:00." Check that **Create order** stays enabled. Move the start to 09:00 and expect the warning to go (the orders only touch). Set the date to 10 Nov and the start to 14:30 and expect no warning, because WO-00004 is still Pending and only accepted orders conflict.
12. **Create an order (P-7).** Fill in every required field with the title `QA order`, 2 checklist items and Amilko, then click **Create order**. Expect the success state "WO-00010 created" with "The technician was notified and needs to confirm the order.", and the buttons **Close** and **Create another**. Click **Create another** and expect an empty form with Amilko preselected. Close the sheet. Expect "QA order" first under **Recent orders**, with Waiting and Pending badges.
13. **Order without technicians (P-7).** Create one more order with Amilko removed. Expect "No technician is assigned, so the order is new and does not appear on this profile." and that it does not show up in Amilko's lists. Afterwards ask Claude to check the new rows in the database: status `waiting` and a `pending` technician row for step 12, status `new` and no technician rows for step 13, the checklist in the order you typed it, and one "New work order" notification for step 12. Claude already confirmed this on WO-00008 and WO-00009; this step confirms it for the sheet you used.
14. **Password label (P-9).** Open Marko Novak, who has not signed in. Expect "Waiting for first sign-in" and a button **Generate new password**. Open Amilko. Expect the button **Reset password**, but click **Cancel** in the dialog so you do not reset him.
15. **Generate a password (P-9).** From **Team** use **Add technician** to create a throwaway technician, and open the profile. Click **Generate new password** and confirm. Expect the credentials dialog with the email and a 12-character password, shown once. Close the dialog and expect the profile to still say "Waiting for first sign-in". The web app does not let technicians sign in, so this step cannot check that the old password stopped working.
16. **Deactivate with open orders (P-10).** On Amilko's profile click **Deactivate technician** and confirm. Expect the message "This technician has open work orders. Reassign or finish them first." inside the dialog. Amilko must still be on the team list afterwards.
17. **Deactivate the throwaway technician (P-10).** On the throwaway profile click **Deactivate technician** and confirm. Expect a redirect to `/team`, no card for that technician, and a 404 when you open the old profile URL.
18. **Phone width.** In the browser device toolbar at 390 px wide, check the profile, the all-orders page and the open sheet. Expect no horizontal page scroll (tables scroll inside their own box) and the sheet filling the full width.
