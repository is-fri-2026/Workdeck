# 006 — Manager dashboard

## Context

`/dashboard` is a bare title today ([page.tsx](apps/web/src/app/(manager)/dashboard/page.tsx)). The PRD requires:

- **MGR-1:** the urgent, active and completed counts, plus the average order time.
- **MGR-2:** the list of active orders.

The goal is a quick view of the manager's day:

- four metric cards, each linking to a filtered `/orders` list;
- a "New work order" button;
- today's active orders.

The Technician workload section (MGR-3) is deferred. It gets a reserved slot now, and ideas for it are at the end of this plan.

`docs/db.md` 8.5 already holds the contract `get_manager_dashboard(p_from, p_to)`, but the function does not exist in the database. `/orders` has no filters yet for priority, finish date or status groups, so this task adds them.


## Decisions (from 17 scoping questions)

These go into PRD section 13 as A-42 to A-46, and A-3 is amended.

| # | Decision |
| --- | --- |
| 1 | Card 2 is **Active**, as in A-3: Waiting + Scheduled + In progress, on any date. |
| 2 | Completed and Average cover **today only**. There is no Today/Week/Month selector, so A-3 is amended. |
| 3 | Urgent and Active show **the number only, with no comparison**. No history snapshots are stored. |
| 4 | The comparison is with the **same time yesterday**: today [00:00, now) against yesterday [00:00, same clock time). |
| 5 | Completed and Average get **mini bars for the last 7 days**, with today highlighted. `docs/Tech.md` is updated. |
| 6 | **Trend colour follows meaning.** Completed ↑ is green and Average ↓ is green. The opposite direction is red, and no change is grey. An arrow and text are always shown. |
| 7 | The comparison is **hidden** when **yesterday has no completed orders** up to the same time. It is also hidden when yesterday has no average, or today has no value. |
| 8 | The header reads "Good afternoon, Marko" (time of day in Ljubljana) and "Here is your overview for Thursday, 12 November 2026." |
| 9 | Urgent links to `/orders?status=open&priority=urgent`. Open = New + Waiting + Scheduled + In progress, so the list count matches the card. |
| 10 | Completed and Average link to `/orders?status=completed&finished=YYYY-MM-DD`, a new filter on `finished_at`. |
| 11 | **Active work orders** shows orders with an appointment today and an Active status, earliest first, at most 5. "View all" goes to `/orders?status=active&from=<today>&to=<today>`. |
| 12 | Columns are Order ID, Client & address, Technician, Job (title + category badge), Priority, Status, and ⋮ (View / Edit / Cancel). A row click opens `/orders?order=<id>`. |
| 13 | ⋮ Edit goes to `/orders?order=<id>&edit=1`, which opens the details panel with the Edit sheet already open. View goes to `/orders?order=<id>`. Cancel runs on the dashboard. |
| 14 | The right column shows a **placeholder** card: "Technician workload — Coming soon". |
| 15 | Realtime is **not** part of this task. The page refreshes on load and after actions. |
| 16 | `/orders` gets two extra status tabs, **Open** and **Active**, after All and before the single statuses. Each shows a count. |
| 17 | Card colours match the existing technician stat cards: Urgent red, Active brand blue, Completed emerald, Average amber. |

## Included

- **Metric cards:** four clickable cards. Completed and Average show the trend against yesterday and 7-day mini bars.
- **Header:** a greeting with today's date. A "New work order" button sits top right, above the fourth card. It is the existing `CreateOrderSheet`.
- **Active work orders:** up to 5 rows, a ⋮ menu, "View all", and an empty state.
- **Workload placeholder:** a card in the right-hand column from the `xl` breakpoint.
- **`/orders` changes:**
  - a Priority select (`priority`);
  - Open and Active tabs (`status=open|active`);
  - a finish-day filter (`finished`), shown as a removable chip "Finished on 12 Nov 2026 ×";
  - the `edit=1` parameter.
- **Backend and docs:** one migration with the read functions, updates to the PRD, Tech.md and db.md, and the task file.

## Excluded

- Workload content: percentages, "Manage team", "View all", and technician location.
- The Realtime subscription (`docs/Tech.md` 7.4).
- A Today/Week/Month selector, trends or charts for Urgent and Active, and history snapshots.
- The "Device" column, because devices are out of scope (PRD 3).
- Header and footer elements from the image (search, bell, branding). The existing header stays as it is.
- Sort controls on `/orders`. A-38 stays newest first.
- The uncommitted change in `technician-card.tsx`. It is left untouched.

## Acceptance criteria

1. **Urgent** counts the company's orders with priority `urgent` and status new, waiting, scheduled or in_progress, with no trend. A click opens `/orders` with the Open tab selected, Priority set to Urgent, and the same count.
2. **Active** counts waiting, scheduled and in_progress orders on any date, with no trend. A click opens `/orders` with the Active tab selected and the same count.
3. **Completed today** counts `completed` orders whose `finished_at` falls today in Ljubljana.
   - The trend is the percentage change against [yesterday 00:00, same time yesterday), and it is hidden when yesterday is 0.
   - The card shows 7 bars, with today highlighted.
   - A click opens `/orders?status=completed&finished=<today>` with the same count.
4. **Average order time** is the mean `duration_seconds` (first Start to last Finish, A-1) of today's completed orders. It shows "—" when there are none.
   - For the trend, lower is better, and it is hidden per decision 7.
   - The card shows 7 bars and links like Completed.
5. `Cancelled` orders are never counted (AC-10). A trend never relies on colour alone: it shows an arrow, text such as "38% vs yesterday", and sr-only text.
6. "New work order" opens the same form as on `/orders`. After a create, the dashboard numbers refresh, and "View order" opens `/orders?order=<id>`.
7. Active work orders shows at most 5 rows: appointment today, an Active status, earliest first.
   - A row click opens the details panel on `/orders`.
   - ⋮ always has View and Edit. Cancel appears only for waiting and scheduled orders.
   - Edit opens the Edit sheet on `/orders`, and closing the sheet removes `edit` from the URL.
   - Cancel asks for confirmation. The order then leaves the list, and the counts update.
8. "View all" opens `/orders?status=active&from=<today>&to=<today>`, and the total there matches the dashboard.
9. A day with nothing active shows "No active work orders today."
10. Layout:
    - Cards take 1, then 2, then 4 columns as the screen widens.
    - Below them, the list and the placeholder sit side by side from `xl`.
    - The page never scrolls horizontally. The table scrolls inside its card.
11. All text is in English and uses Design.md tokens, tabular numerals, and dates in Europe/Ljubljana.
12. Existing `/orders` filters (`q`, `status`, `from`, `to`, `page`, `order`) work as before. The new parameters survive tab changes, search and pagination.
13. A manager of another company sees only their own numbers, because the RPCs use `private.managed_company_id()`.

## Architecture and design

### Database: new migration `supabase/migrations/<ts>_manager_dashboard.sql`

All functions are `security invoker`, `stable`, with `search_path = ''`. `EXECUTE` is revoked from `public`, `anon` and `service_role`, and granted to `authenticated` only (`docs/db.md` 8.5).

- **`get_manager_dashboard(p_from, p_to)`** implements the existing contract unchanged. One aggregate over the company's `work_orders` returns one row:
  - `urgent_open`: urgent and new, waiting, scheduled or in_progress;
  - `active`: waiting, scheduled or in_progress;
  - `completed` and `round(avg(duration_seconds))` for `completed` orders with `finished_at` in [p_from, p_to).

  The page calls it twice: for today [00:00, now), and for yesterday [00:00, same time).
- **`get_manager_daily_completed(p_from, p_to) returns table(day date, completed_orders int, average_duration_seconds int)`** is new. It groups by `(finished_at at time zone private.app_timezone())::date` and feeds the mini bars. It follows the pattern of `get_technician_daily_activity` in [20261110200906_technician_profile.sql](supabase/migrations/20261110200906_technician_profile.sql).
- **`get_work_orders`** is dropped and re-created, because its signature changes. The new signature is `(p_search, p_statuses order_status[], p_priority order_priority, p_from, p_to, p_finished_from, p_finished_to, p_sort text default 'newest', p_limit, p_offset)`.
  - A null or empty `p_statuses` means every status. Otherwise the filter is `wo.status = any(p_statuses)`.
  - `p_sort = 'earliest'` sorts by `scheduled_start asc`. The default stays desc (A-38).
- **`get_work_order_counts`** is dropped and re-created with the same non-status filters (`p_priority`, `p_finished_*`).
- The only caller of both functions is [orders/page.tsx](apps/web/src/app/(manager)/orders/page.tsx), which changes in the same PR.

### Web: lib

- [labels.ts](apps/web/src/lib/labels.ts): `ORDER_STATUS_GROUPS = { open: [4 statuses], active: [3 statuses] }`, with the labels "Open" and "Active".
- [time.ts](apps/web/src/lib/time.ts) gets four helpers:
  - `sameTimeYesterday(now)`: the same wall-clock time on the previous Ljubljana day, using `subDays` on a `TZDate`, so it is safe across DST changes;
  - `greeting(now)`: morning from 05 to 11, afternoon from 12 to 17, evening otherwise;
  - `lastDays(n, now)`: an array of "yyyy-MM-dd" days;
  - a formatter for "Thursday, 12 November 2026".
- New `apps/web/src/lib/dashboard.ts`: `compareWithYesterday(today, yesterday, better: "higher" | "lower")` returns `{ percent, direction, tone }`. It returns `null` when `yesterday` is null or 0, or when `today` is null.

### Web: components (extend existing ones first, Design.md 9.7)

- [stat-card.tsx](apps/web/src/components/admin/stat-card.tsx) gets optional `href` and `footer` props.
  - With `href`, the whole card becomes a `Link`, with the hover shadow (Design.md 4.2), a focus ring, and a `ChevronRight` after the label.
  - New icon keys: `urgent` (TriangleAlert) and `orders-active` (Activity). The existing `orders-completed` and `average-time` icons are reused.
- New `components/manager/dashboard-trend.tsx` shows an arrow and "38% vs yesterday". Good is `text-emerald-600`, bad is `text-destructive`, and no change is `text-muted-foreground`.
- New `components/manager/dashboard-sparkline.tsx` is a client component: recharts inside `ChartContainer`, following [weekly-activity-charts.tsx](apps/web/src/components/manager/weekly-activity-charts.tsx).
  - 7 bars with no axes, in the card's accent colour. Today is at opacity 1, the other days at 0.3.
  - A tooltip shows the day and the value.
- New `components/manager/active-orders-card.tsx`.
  - Reuses `Table`, `UserAvatar`, `PriorityBadge`, `OrderStatusBadge`, `CategoryBadge` and `EmptyState`.
  - Each row is one link, using the `after:absolute inset-0` pattern from [work-orders-table.tsx](apps/web/src/components/manager/work-orders-table.tsx). The ⋮ trigger sits above the overlay.
- [order-actions-menu.tsx](apps/web/src/components/manager/order-actions-menu.tsx) gets optional `viewHref`, `editHref` and `canCancel` props (`canCancel` defaults to true). The details panel keeps its current use. The rules come from `orderPermissions` in [orders.ts](apps/web/src/lib/orders.ts).
- [create-order-sheet.tsx](apps/web/src/components/manager/create-order-sheet.tsx): when `pathname !== "/orders"`, "View order" goes to `/orders?order=<id>`.
- [edit-order-sheet.tsx](apps/web/src/components/manager/edit-order-sheet.tsx) gets a `defaultOpen` prop. Closing the sheet calls `router.replace` without `edit`. [order-details.tsx](apps/web/src/components/manager/order-details.tsx) passes `defaultOpen` when `edit=1` and `canEdit` are both true.
- [orders/actions.ts](apps/web/src/app/(manager)/orders/actions.ts): `revalidateOrders()` also calls `revalidatePath("/dashboard")`.
- [order-status-tabs.tsx](apps/web/src/components/manager/order-status-tabs.tsx): adds "Open" and "Active" after "All", followed by a divider. Each group's count is the sum of its statuses.

### Web: pages

- **Dashboard** ([page.tsx](apps/web/src/app/(manager)/dashboard/page.tsx)) calls `requireRole("manager")`, then runs these reads in one `Promise.all`:
  - `get_manager_dashboard`, twice;
  - `get_manager_daily_completed` for the last 7 days;
  - `get_work_orders({ p_statuses: active, p_from/p_to: today, p_sort: "earliest", p_limit: 5 })`;
  - the technician list for the picker, the same query as on `/orders`.

  `PageHeader` holds the greeting, the date, and the `CreateOrderSheet` ("New work order", `showViewOrder`).
- **Orders** ([page.tsx](apps/web/src/app/(manager)/orders/page.tsx)):
  - parses `status` (one of the 6 statuses or a group), `priority`, `finished` and `edit`;
  - adds Priority as a `ListFilters` select, as on [team/[id]/orders](apps/web/src/app/(manager)/team/[id]/orders/page.tsx);
  - renders the `finished` chip as a link that removes the parameter;
  - keeps the new parameters in `ordersHref`, the tabs, the row `href` and "Clear filters".

## Prerequisites

- The migration is applied through the Supabase MCP. If `apply_migration` is declined in the VS Code panel (known from memory), **I stop and ask you to apply it from a Claude Code CLI session**. DDL never goes through `execute_sql`. After that I run `list_migrations`, rename the file to the recorded version, and compare `md5(prosrc)` with the file.
- QA of the trends and bars needs orders completed today and yesterday before the current time. The system has no seed data (PRD 3), so they must be entered through the mobile app. I will first check through the MCP what already exists.
- Branch: the current `feat/manager-work-orders` (the dashboard depends on it) or a new `feat/manager-dashboard` cut from it. You choose at commit time.

## Implementation steps

1. Write the task file `apps/web/tasks/006-MANAGER-DASHBOARD.TODO.md` and update the docs:
   - PRD: amend A-3 and add A-42 to A-46;
   - Tech.md: the Charts row in 2.2, the route table, and the `/orders` parameters;
   - db.md 8.5: the new signatures and `get_manager_daily_completed`.
2. Write the migration, then run `apply_migration`, `list_migrations`, `get_advisors` (security and performance), and `generate_typescript_types`. Write the types to `apps/web/src/lib/database.types.ts`, and to the mobile copy if it exists (Tech.md 5.3).
3. Update the lib files (`labels.ts`, `time.ts`, `dashboard.ts`) and add the unit tests.
4. Update `/orders`: the parameters, the Priority select, the group tabs, the `finished` chip, and `edit=1` (EditOrderSheet and OrderDetailsContent).
5. Make the shared changes: `StatCard`, `OrderActionsMenu`, `CreateOrderSheet`, and the `/dashboard` revalidation.
6. Build the dashboard: trend, sparkline, active orders card, workload placeholder, and the page.
7. Verify and report as `CLAUDE.md` defines.

## Verification

1. `pnpm typecheck` and `pnpm lint` both pass clean. The real output goes in the report.
2. Four unit tests: `pnpm vitest run apps/web/src/lib/dashboard.test.ts apps/web/src/lib/time.test.ts`.
   - `compareWithYesterday`: higher is better, lower is better, and null when yesterday is 0 or null.
   - `sameTimeYesterday` across the change to summer time (DST).
3. Read-only checks through the Supabase MCP:
   - Raw counts from `work_orders` for the company: urgent open, active, completed today and yesterday up to the same time, and the average.
   - The same RPCs run as the manager (`set local role authenticated` + `request.jwt.claims`) inside a transaction that ends with `rollback`.
   - I paste the real rows and compare them. The same goes for `get_work_orders` with `p_statuses`, `p_priority`, `p_finished_*` and `p_sort`.
4. `scripts/verify.ts` signs in as a manager, calls the same RPCs through supabase-js, and is deleted afterwards. If `.env.local` has no manager credentials, I ask you, or I list this under Not verified.
5. The manual QA checklist covers card clicks, ⋮ actions, View all, creating an order, the empty state, and the layout at phone width. It goes in the final report.

## Ideas for the Technician workload section (not in this task)

**Important:** the image shows percentages (90 %, 70 %) and capacity bars. That conflicts with **MGR-3** ("There is no percentage score") and **Design.md 5.5** ("Do not show a percentage score… such as a capacity bar"). Each technician should show **scheduled hours and order count** instead, for example "6 h 30 min · 3 orders", plus an availability badge (On site / On break / Available, from `technician_availability`). The contract `get_technician_workload(p_from, p_to)` already exists in db.md.

Options for "View all":

1. **Side sheet (recommended to start).** It uses the same pattern as the Create and Edit sheets.
   - It lists every active technician, sorted by scheduled hours, with a search box. Clicking a technician opens `/team/[id]`.
   - The manager stays on the dashboard, and no new route is needed.
2. **Dedicated `/workload` page.** A technician × weekday grid shows hours and order count per day, with a Day/Week toggle and URL parameters like the other screens. This suits planning the week, and MGR-3 is already its own "Workload" area in the PRD.
3. **Extend `/team`.** Add a "by workload" sort or view to the existing technician cards. This needs no new page, but it overlaps with the "Manage team" link, since both would go to `/team`.
4. **Expand in place.** "Show all" expands the list inside the card, with scrolling. This is the simplest option, but it stops working well beyond about 10 technicians.

Recommendation: build option 1 first, and move to option 2 when a weekly view is needed. The sheet can then link to "Open full workload".

## Review findings

Reviewed on 2026-11-12 against the acceptance criteria above. The result is **REWORK** because of one confirmed defect (F-1). Every number that can be checked against the database matches. The UI still needs the manual steps at the end.

### Verdicts

| AC | Verdict | Evidence |
| --- | --- | --- |
| 1 Urgent | MANUAL (data PASS) | Raw SQL: urgent open = 1. `get_manager_dashboard` as the manager: `urgent_open: 1`. Via supabase-js, `/orders?status=open&priority=urgent` returns total 1 (WO-00002), and the Open tab count with priority=urgent is 1. |
| 2 Active | MANUAL (data PASS) | Raw: 4. RPC: `active: 4`. `/orders?status=active` total: 4. Active tab count: 4. |
| 3 Completed today | MANUAL (data PASS) | Raw: 1 today, and 2 yesterday up to the same time. RPC: today `completed: 1`, yesterday `completed: 2`. `get_manager_daily_completed`: 10 Nov 1, 11 Nov 2, 12 Nov 1. `/orders?status=completed&finished=2026-11-12`: total 1, tab count 1. The `compareWithYesterday` and `sameTimeYesterday` (DST) unit tests pass. |
| 4 Average | MANUAL (data PASS) | Raw: 54718 s today, 191 s yesterday. The RPC returns the same. Daily RPC averages: 3600 / 191 / 54718. |
| 5 Cancelled, trend a11y | MANUAL (counting PASS) | The company has 2 cancelled orders out of 10. The RPC returns `active: 4`, and completed counts only `completed`, matching raw counts that exclude cancelled. The arrow, text and sr-only text are UI. |
| 6 New work order | MANUAL | The UI flow and the refresh after the server action. |
| 7 Active list and ⋮ | MANUAL (data PASS) | The page's own call (active statuses, today, `earliest`, limit 5) returns WO-00008 (waiting), total 1, which equals raw "active today" = 1. Over all 10 orders, `p_sort => 'earliest'` returns `scheduled_start` ascending, and the default returns it descending. |
| 8 View all | MANUAL (data PASS) | Dashboard list total 1 = `/orders?status=active&from=2026-11-12&to=2026-11-12` total 1. |
| 9 Empty state | MANUAL | Needs a company with no active orders today. |
| 10 Layout | MANUAL | Breakpoints and scrolling. |
| 11 English, tokens, Ljubljana | MANUAL (time math PASS) | `scripts/verify.ts` windows: today is 2026-11-12T00:00+01:00 to 2026-11-13T00:00+01:00. Yesterday is 2026-11-11T00:00+01:00 to 18:09:53Z (19:09:53 Ljubljana). The 7 days are 6 to 12 Nov. The DST unit test passes. Card colours match `team/page.tsx:98,104` and `technician-stats.tsx:33,45`. |
| 12 /orders filters | MANUAL | The unfiltered total is still 10. Keeping parameters across tabs, search and pagination is UI. |
| 13 Company isolation | PASS | As Jaka Sitijanor (another company), all four RPCs return zeros or 0 rows for 2000 to 2100, while Mercator has 10 orders. `anon` gets `42501 permission denied for function get_manager_dashboard`. `proacl` on all four is `{postgres=X, authenticated=X}`. |

Database state: migration `20261112175525_manager_dashboard` is recorded, and `md5(prosrc)` of all four functions equals the bodies in the file. The advisors report nothing new (`rls_auto_enable` and leaked password protection were there before; unused indexes are INFO).

### Confirmed defects

**F-1: `pnpm typecheck` fails because the database types were never regenerated.** Severity: high. It blocks the CLAUDE.md gate. `next.config` does not set `ignoreBuildErrors`, so `next build` should fail the same way (not run, because it takes longer than seconds).

- **Evidence:** `pnpm typecheck` exits with code 1 and 15 errors, all in `src/app/(manager)/dashboard/page.tsx`.
  - Lines 62, 64 and 66, TS2345: `"get_manager_dashboard"` and `"get_manager_daily_completed"` are not assignable to the union of RPC names.
  - Lines 94 to 184, TS2339: `completed`, `average_duration_seconds`, `day`, `completed_orders`, `urgent_open` and `active` do not exist on the row type.
- **Cause:** `apps/web/src/lib/database.types.ts` is unchanged since commit 8fed749.
  - It has no `get_manager_dashboard` or `get_manager_daily_completed`.
  - It still declares `get_work_orders` with `p_status` (line 1065).
  - Implementation step 2 (`generate_typescript_types`) was skipped.
- **Side effect:** `/orders/page.tsx` compiles only because its RPC arguments are not checked against the real signatures, so `p_statuses`, `p_priority`, `p_finished_*` and `p_sort` are unchecked. After regenerating, run typecheck again, because new errors may appear there.
- **Reproduce:** run `pnpm typecheck` at the repository root.
- **Note for the fix:** the database also holds migration `20261112084656_technician_statistics`. It exists on `origin/feat/mobile-statistics` and `origin/feat/mobile-profile`, but not on this branch, so the regenerated types will include its objects.

### Uncertainties (not confirmed, so check them rather than assume)

- **U-1: the sparkline may add a focus stop inside the card link.** Recharts 3.8.0 turns `accessibilityLayer` on by default (`lib/chart/CartesianChart.js:31`). `lib/container/RootSurface.js:54,59` then gives the chart `tabIndex=0` and `role="application"`. `DashboardSparkline` does not pass `accessibilityLayer={false}`. If this happens, the Completed and Average links contain a focusable element: interactive content nested inside `<a>`, plus an extra Tab stop. This comes from reading library source, not from a rendered page. See manual step 13.
- **U-2: the Cancel confirmation text.** On the dashboard, it says "It stays in the list", but AC 7 expects the order to leave the dashboard list. The text is shared with the details panel. Check it on screen in step 7.
- **U-3: scroll position.** The ⋮ View and Edit links use `scroll={false}`, but the row link does not. Going from a scrolled dashboard to `/orders` may keep the scroll offset. Check it in step 7.
- **U-4: a long trend value.** With today's data, the Average trend reads "28548%". Check that it fits the card at every width (step 10).
- **U-5: `technician-card.tsx`.** Its diff is a layout change unrelated to this task, and the plan says the earlier uncommitted change stays untouched. Git cannot show whether this session also edited it, so confirm it is your change.

### Rework scope

**Required (F-1):**

1. Run `generate_typescript_types` through the Supabase MCP and overwrite `apps/web/src/lib/database.types.ts` with the result. There is no mobile copy to update.
   - The output will also contain the objects from `technician_statistics` (another branch). Keep them, because the types mirror the shared database.
2. Run `pnpm typecheck` until it is clean.
   - Fix any new errors in `orders/page.tsx` or `dashboard/page.tsx` in the TypeScript code.
   - Do not change an RPC signature to make the types pass.
3. Run `pnpm lint` and the two unit test files again, and paste the real output into the end-of-task report.

**Do not:**

- Apply, edit or rename the migration. It is already applied as version `20261112175525`, and the deployed function bodies match the file. Running it again fails on `drop function` of the old signatures.
- Change the acceptance criteria or the decisions table.

**Only if confirmed on screen first (manual steps 7, 10 and 13).** An unconfirmed item stays as it is.

- **U-1:** pass `accessibilityLayer={false}` to `BarChart` in `dashboard-sparkline.tsx`. The `figcaption` already gives screen readers the 7-day summary.
- **U-2:** make the Cancel description true on the dashboard, for example by letting the caller pass it to `OrderActionsMenu` or by dropping "It stays in the list". The details panel keeps its current text.
- **U-3:** remove `scroll={false}` from the View and Edit links in `OrderActionsMenu`. Only the dashboard passes `viewHref` and `editHref`, so the details panel is unaffected.
- **U-4:** let the trend wrap or shrink inside the card at narrow widths.
- **U-5:** if the `technician-card.tsx` change is not yours, revert it.

### Checks run

- `pnpm typecheck`: **failed**, 15 errors (F-1).
- `pnpm lint`: `$ pnpm -r lint` / `$ eslint`, exit code 0.
- `pnpm vitest run apps/web/src/lib/dashboard.test.ts apps/web/src/lib/time.test.ts`: `Test Files 2 passed (2)`, `Tests 10 passed (10)`.
- Supabase MCP: `list_migrations`, a `pg_proc` md5 and ACL comparison, raw counts, the RPCs as `authenticated` with JWT claims for Erik Cojz and Jaka Sitijanor, `anon` denial, and `get_advisors` (security and performance).
- `scripts/verify.ts`: signed in as the verify manager (Erik Cojz, Mercator) with the publishable key. It called every RPC with the page's own time helpers and `ORDER_STATUS_GROUPS`, and it was deleted afterwards.

### Manual QA steps

Sign in as a Mercator manager (Erik Cojz). The values below were true at 19:10 on 12 Nov 2026. They change with the time of day and with new data.

1. **(AC 1)** Open `/dashboard`.
   - Expected: Urgent orders shows **1** and has no trend line.
   - Click the card. Expected: the URL is `/orders?status=open&priority=urgent`, the Open tab is selected with count 1, the Priority select shows Urgent, and the list shows 1 order (WO-00002).
2. **(AC 2)** Go back to `/dashboard`.
   - Expected: Active orders shows **4** and has no trend line.
   - Click the card. Expected: the URL is `/orders?status=active`, the Active tab is selected with 4, and the list shows 4 orders.
3. **(AC 3)** On `/dashboard`, look at Completed today.
   - Expected: **1**, with "↓ 50%" in red and "vs yesterday" below it.
   - Expected: 7 bars. The rightmost bar (today) is solid, the others are faded, and 10 and 11 Nov are taller than the empty days.
   - Hover the 11 Nov bar. Expected: a tooltip with the day name and "2 orders completed".
   - Click the card. Expected: the URL is `/orders?status=completed&finished=2026-11-12`, a chip reads "Finished on 12 Nov 2026 ×", the Completed tab count is 1, and the list has 1 row (WO-00004).
   - Click × on the chip. Expected: the chip disappears and the list shows every completed order.
4. **(AC 4)** On `/dashboard`, look at Average order time.
   - Expected: **15 h 11 min**, with "↑ 28548%" in red and "vs yesterday".
   - Expected: the 11 Nov bar is small and the 12 Nov bar is tall.
   - Click the card. Expected: the same URL and list as in step 3.
5. **(AC 5)** Turn on a screen reader (Narrator or NVDA), or open the browser accessibility inspector, and focus the Completed today card.
   - Expected: it announces "Down 50% from the same time yesterday".
   - Expected: an arrow is visible next to the percentage.
6. **(AC 6)** Click "New work order" at the top right.
   - Expected: the same form as on `/orders`.
   - Create an order for today, assign a technician, and save. Expected: the success screen.
   - Click "View order". Expected: `/orders?order=<id>` with the details panel open.
   - Go back to `/dashboard`. Expected: the counts include the new order. If it is Waiting, Active is 1 higher, and the order appears in Active work orders.
7. **(AC 7, U-2, U-3)** Check the Active work orders list.
   - Expected: at most 5 rows, with the earliest appointment on top.
   - Scroll down a little and click a row, not ⋮. Expected: `/orders?order=<id>` opens with the details panel, and the page starts at the top.
   - Go back. Open ⋮ on a Waiting row. Expected: View order, Edit order, a separator, then Cancel order.
   - On an In progress row, if there is one: only View and Edit.
   - Click Edit order. Expected: `/orders?order=<id>&edit=1` with the Edit sheet open.
   - Close the sheet. Expected: `&edit=1` leaves the URL and the details panel stays open.
   - Reload the page. Expected: the sheet does not open again.
   - Back on the dashboard, open ⋮ on the order from step 6 and choose Cancel order. Expected: a confirmation dialog. Note whether it says "It stays in the list" (U-2).
   - Confirm. Expected: the row disappears, and both the Active orders card and the "View all" count drop by 1.
8. **(AC 8)** Click "View all (n)".
   - Expected: the URL is `/orders?status=active&from=2026-11-12&to=2026-11-12`.
   - Expected: the Active tab count and "Showing … of n" both equal the dashboard number.
9. **(AC 9)** Sign in as a manager of a company with no orders today, for example Jaka Sitijanor's company.
   - Expected: "No active work orders today." with an icon.
   - Expected: the cards show 0, 0, 0 and "—", with no trend lines.
10. **(AC 10, U-4)** In the browser devtools, change the window width.
    - Below 640 px: the cards are in 1 column.
    - From 640 to 1279 px: 2 columns.
    - From 1280 px: 4 columns, with Active work orders and "Technician workload: Coming soon" side by side.
    - At 375 px: the page never scrolls sideways, the orders table scrolls sideways inside its card, and "28548%" fits inside the Average card.
11. **(AC 11)** Check the header and text.
    - After 18:00, the header reads "Good evening, Erik" (the morning greeting runs from 05 to 11, the afternoon one from 12 to 17).
    - It also reads "Here is your overview for Thursday, 12 November 2026."
    - All text is in English, and the numbers do not change width.
12. **(AC 12)** On `/orders`, check that the filters keep each other.
    - Set Priority to Urgent, then click the Active tab. Expected: `priority` stays in the URL.
    - Type a search. Expected: `status` and `priority` stay.
    - With more than 10 results, go to page 2 and change the tab. Expected: back to page 1, and the other filters stay.
    - Open `/orders?finished=2026-11-12&q=WO` and click a tab. Expected: `finished` and `q` stay.
    - Use "Clear filters" in the empty state. Expected: every filter is removed.
    - Old URLs such as `/orders?status=scheduled&from=…&to=…` work as before.
13. **(U-1)** On `/dashboard`, press Tab from the header through the cards.
    - Expected: exactly one stop per card.
    - If focus lands on the chart inside the Completed or Average card (an outline around the bars), U-1 is a defect.

## Manual QA

Re-reviewed on 2026-11-12 at 19:30 (Ljubljana) against the acceptance criteria. This replaces the REWORK verdict in "Review findings" above. **F-1 is fixed, and no acceptance criterion fails.** Every number that can be checked against the database matches. The rest needs the steps below.

### Verdicts

| AC | Verdict | Evidence |
| --- | --- | --- |
| 1 Urgent | MANUAL (data PASS) | Raw SQL for Mercator: urgent open = 1. `get_manager_dashboard` as Erik Cojz: `urgent_open: 1`. In `verify.ts`, `/orders?status=open&priority=urgent` returns total 1 (WO-00002, scheduled, urgent), and the Open tab count is 1. |
| 2 Active | MANUAL (data PASS) | Raw: 4. RPC: `active: 4`. `/orders?status=active` returns total 4 and tab count 4 (WO-00008, -03, -06, -02). |
| 3 Completed today | MANUAL (data PASS) | Raw: 1 today, 2 yesterday up to 18:27:58Z. RPC: `completed` 1 and 2. `compareWithYesterday` gives `{50, down, bad}`. `get_manager_daily_completed`: 10 Nov 1, 11 Nov 2, 12 Nov 1, and the page fills 6–9 Nov with 0. `/orders?status=completed&finished=2026-11-12` returns total 1 (WO-00004), tab count 1. Unit tests pass, including "null when yesterday is 0". |
| 4 Average | MANUAL (data PASS) | Raw: 54718 s today, 191 s yesterday. The RPC returns the same. The card value is "15 h 11 min", and the trend is `{28548, up, bad}`. Telemach's RPC returns `average_duration_seconds: null`, which the card shows as "—". |
| 5 Cancelled, trend a11y | MANUAL (counting PASS) | Mercator has 10 orders: 4 completed, 4 active, 2 cancelled, 0 new. The RPC returns `active: 4` and counts only `completed` as completed, so the cancelled orders are not counted. The arrow, text and sr-only text need a screen. |
| 6 New work order | MANUAL | The UI flow, plus the refresh after the server action. |
| 7 Active list and ⋮ | MANUAL (data PASS) | The page's own call (active statuses, today, `earliest`, limit 5) returns WO-00008 (waiting, 08:00Z), total 1, which equals raw "active today" = 1. Over all 10 orders, `p_sort => 'earliest'` returns `scheduled_start` ascending, and the default returns it descending. |
| 8 View all | MANUAL (data PASS) | Dashboard list total 1 = `/orders?status=active&from=2026-11-12&to=2026-11-12` total 1, tab count 1. |
| 9 Empty state | MANUAL | As Jaka Sitijanor (Telemach), `get_work_orders` returns 0 rows. The empty state itself needs a screen. |
| 10 Layout | MANUAL | Breakpoints and scrolling. |
| 11 English, tokens, Ljubljana | MANUAL (time math PASS) | `verify.ts` windows: today is 2026-11-12T00:00+01:00 to 2026-11-13T00:00+01:00. Yesterday is 2026-11-11T00:00+01:00 to 18:29:00Z. The 7 days are 6 to 12 Nov. The greeting is "Good evening", and the header reads "Here is your overview for Thursday, 12 November 2026." The DST unit test passes. |
| 12 /orders filters | MANUAL | The unfiltered total is still 10 (tab count 10). An empty `p_statuses` also returns 10. Keeping parameters across tabs, search and pagination is UI. |
| 13 Company isolation | PASS | As Jaka Sitijanor, all four RPCs return zeros or 0 rows for 2000 to 2100, while Mercator has 10 orders. `anon` gets `42501: permission denied for function get_manager_dashboard`. `proacl` on all four is `{postgres=X/postgres,authenticated=X/postgres}`. |

### F-1 status

**Resolved.**

- `pnpm typecheck` exits with code 0.
- `database.types.ts` now declares `get_manager_dashboard` and `get_manager_daily_completed`.
- It declares `get_work_orders` with `p_statuses`, `p_priority`, `p_finished_from`, `p_finished_to` and `p_sort`, and `get_work_order_counts` with the new filters. These match `pg_get_function_identity_arguments` in the database.

### Database state

- `list_migrations` records `20261112175525_manager_dashboard`.
- `md5(prosrc)` of all four functions equals the bodies in the migration file: `857395aa…` (dashboard), `9a9e7e19…` (daily), `724ce0cb…` (orders) and `41b319b4…` (counts).
- All four are `stable`, `security invoker`, with `search_path=""`.
- Security advisors: only `rls_auto_enable` and leaked password protection, both there before this task. Performance advisors: only unused indexes, at INFO level.

### Still open (uncertainties, not defects)

The code for U-1 to U-5 is unchanged since the first review. Each item stays open until it is seen on screen:

- **U-1:** focus may stop on the sparkline inside the card link (step 13).
- **U-2:** the Cancel confirmation says "It stays in the list" (step 7).
- **U-3:** scroll position after ⋮ View or Edit (step 7).
- **U-4:** "28548%" may not fit the Average card (step 10).
- **U-5:** confirm that the `technician-card.tsx` change is yours (step 14).

### Checks run

- `pnpm typecheck`: `$ pnpm -r typecheck` / `$ next typegen && tsc --noEmit` / `✓ Types generated successfully`, exit code 0.
- `pnpm lint`: `$ pnpm -r lint` / `$ eslint`, exit code 0.
- `pnpm vitest run apps/web/src/lib/dashboard.test.ts apps/web/src/lib/time.test.ts`: `Test Files 2 passed (2)`, `Tests 10 passed (10)`.
- Supabase MCP:
  - `list_migrations`;
  - a `pg_proc` md5, ACL and config comparison;
  - raw counts per manager's company;
  - the RPCs as `authenticated` with JWT claims for Erik Cojz and Jaka Sitijanor, each inside a transaction that ends with `rollback`;
  - the `anon` denial;
  - `get_advisors` (security and performance).
- `scripts/verify.ts`:
  - signed in as the verify manager (Erik Cojz, Mercator) with the publishable key;
  - called every dashboard RPC with the page's own helpers (`dayRange`, `sameTimeYesterday`, `lastDays`, `ORDER_STATUS_GROUPS`, `compareWithYesterday`);
  - applied the `/orders` parameter mapping to each card link and to View all;
  - was deleted afterwards.

### Steps

Sign in as a Mercator manager (Erik Cojz). The values below were true at 19:30 on 12 Nov 2026. If you run QA on another day or after new orders, the numbers differ. In that case, check that each card equals the list it opens.

1. **(AC 1)** Open `/dashboard`.
   - Expected: Urgent orders shows **1**, with no trend.
   - Click the card. Expected: the URL is `/orders?status=open&priority=urgent`, the Open tab is selected with count 1, the Priority select shows Urgent, and the list has 1 row (WO-00002).
2. **(AC 2)** Go back to `/dashboard`.
   - Expected: Active orders shows **4**, with no trend.
   - Click the card. Expected: the URL is `/orders?status=active`, the Active tab is selected with 4, and the list has 4 rows.
3. **(AC 3)** On `/dashboard`, look at Completed today.
   - Expected: **1**, with "↓ 50%" in red and "vs yesterday" below it.
   - Expected: 7 bars. The rightmost bar (today) is solid, the others are faded, and 10 and 11 Nov are taller than the empty days.
   - Hover the 11 Nov bar. Expected: a tooltip with "Wednesday, 11 Nov" and "2 orders completed".
   - Click the card. Expected: the URL is `/orders?status=completed&finished=2026-11-12`, a chip reads "Finished on 12 Nov 2026 ×", the Completed tab count is 1, and the list has 1 row (WO-00004).
   - Click × on the chip. Expected: the chip disappears, `finished` leaves the URL, and the list shows every completed order (4).
4. **(AC 4)** On `/dashboard`, look at Average order time.
   - Expected: **15 h 11 min**, with "↑ 28548%" in red and "vs yesterday".
   - Expected: the 11 Nov bar is small and the 12 Nov bar is tall.
   - Click the card. Expected: the same URL and list as in step 3.
5. **(AC 5)** Turn on a screen reader (Narrator or NVDA), or open the browser's accessibility inspector, and focus the Completed today card.
   - Expected: it announces "Down 50% from the same time yesterday".
   - Expected: an arrow is visible next to the percentage, so the trend does not rely on colour.
6. **(AC 6)** Click "New work order" at the top right.
   - Expected: the same form as on `/orders`.
   - Create an order for today, assign a technician, and save. Expected: the success screen.
   - Click "View order". Expected: `/orders?order=<id>` with the details panel open.
   - Go back to `/dashboard`. Expected: the counts include the new order. If it is Waiting, Active is 5, and the order appears in Active work orders.
7. **(AC 7, U-2, U-3)** Check the Active work orders list.
   - Expected: at most 5 rows, with the earliest appointment on top.
   - Scroll down a little and click a row, not ⋮. Expected: `/orders?order=<id>` opens with the details panel, and the page starts at the top.
   - Go back. Open ⋮ on a Waiting row. Expected: View order, Edit order, a separator, then Cancel order.
   - On an In progress row, if there is one: only View order and Edit order.
   - Scroll the dashboard down a little and choose Edit order. Expected: `/orders?order=<id>&edit=1` with the Edit sheet open. Note whether the page opened scrolled down (U-3).
   - Close the sheet. Expected: `&edit=1` leaves the URL and the details panel stays open.
   - Reload the page. Expected: the Edit sheet does not open again.
   - Back on the dashboard, open ⋮ on the order from step 6 and choose Cancel order. Expected: a confirmation dialog. Note whether it says "It stays in the list" (U-2), which is not true on the dashboard.
   - Confirm. Expected: the row disappears, and both the Active orders card and the "View all" count drop by 1.
8. **(AC 8)** Click "View all (n)".
   - Expected: the URL is `/orders?status=active&from=2026-11-12&to=2026-11-12`.
   - Expected: the Active tab count and "Showing … of n" both equal the dashboard number.
9. **(AC 9)** Sign in as Jaka Sitijanor (Telemach, no orders).
   - Expected: "No active work orders today." with an icon, and "View all" without a number.
   - Expected: the cards show 0, 0, 0 and "—", with no trend lines.
10. **(AC 10, U-4)** In the browser devtools, change the window width.
    - Below 640 px: the cards are in 1 column.
    - From 640 to 1279 px: 2 columns.
    - From 1280 px: 4 columns, with Active work orders and "Technician workload: Coming soon" side by side.
    - At 375 px: the page never scrolls sideways, and the orders table scrolls sideways inside its card.
    - At 375 px and at 1280 px: "15 h 11 min" and "↑ 28548%" fit inside the Average card. They may wrap, but they must not overflow (U-4).
11. **(AC 11)** Check the header and text.
    - After 18:00, the header reads "Good evening, Erik". From 05 to 11 it reads "Good morning", and from 12 to 17 "Good afternoon".
    - It also reads "Here is your overview for Thursday, 12 November 2026."
    - All text is in English, and the numbers do not change width.
12. **(AC 12)** On `/orders`, check that the filters keep each other.
    - Set Priority to Urgent, then click the Active tab. Expected: `priority` stays in the URL.
    - Type a search. Expected: `status` and `priority` stay.
    - With more than 10 results, go to page 2 and change the tab. Expected: back to page 1, and the other filters stay.
    - Open `/orders?finished=2026-11-12&q=WO` and click a tab. Expected: `finished` and `q` stay.
    - Use "Clear filters" in the empty state. Expected: every filter is removed.
    - Old URLs such as `/orders?status=scheduled&from=2026-11-10&to=2026-11-12` work as before.
13. **(U-1)** On `/dashboard`, press Tab from the header through the cards.
    - Expected: exactly one stop per card.
    - If focus lands on the chart inside the Completed or Average card (an outline around the bars), U-1 is a defect. Fix it with `accessibilityLayer={false}` on `BarChart`.
14. **(U-5)** Before committing, run `git diff apps/web/src/components/manager/technician-card.tsx`.
    - Expected: it is your own layout change from before this task.
    - If it is not, revert it. It is outside this task's scope.
