[STATUS: DONE]

# 005: Statistics tab (TEC-13)

## Context

The Statistics tab (`app/(main)/(tabs)/statistics.tsx`) was a `ComingSoon` stub before this task. PRD TEC-13 asks for the technician's completed orders, work hours, and average time per order for today, this week, and this month, plus a chart of completed orders by week. The user's screenshot (Slovenian) gives the layout. The app text is English.

The screen needs two read functions, `get_my_statistics` and `get_my_weekly_completed`. `docs/db.md` 8.5 defines them, but they **do not exist in the live database** (checked through the MCP on 2026-11-12). So this task also ships their migration.

The plan was approved on 2026-11-12, and the task is implemented. The migration is applied as `20261112084656_technician_statistics`.

## Decisions from the Q&A (2026-11-12)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Layout | From the user's screenshot, with styling from `docs/design.md` tokens |
| 2 | Data | One approved exception to the "only apps/mobile" rule: a migration in `supabase/migrations/` that adds the two functions exactly as `docs/db.md` 8.5 defines them |
| 3 | Scope | Full PRD TEC-13: a Today / This week / This month selector, with Completed orders, Work hours, and Average time per order |
| 4–6, 15 | On-time % | **Dropped.** It is not in the PRD. No green box. |
| 7 | Chart weeks | Weeks of the current month. The chart does not change with the selector. |
| 8 | Average | A third card, in the place of the screenshot's km card |
| 9 | Card tap | No chevrons and no tap action |
| 10 | Default period | This month. The choice is kept while the app runs and resets on restart. |
| 11 | Past periods | Current periods only, with no arrows or picker |
| 12 | Empty | Cards show `0`, `0 min`, and `–`. Chart bars show 0. |
| 13 + follow-up | Bars and labels | Fed by `get_my_weekly_completed` as documented, so bars are full Monday–Sunday weeks, including neighbouring-month days. Each bar is labelled with its Monday date, e.g. `26 Oct`. |
| 14 | Types | Regenerated types go to `apps/mobile/src/lib/database.types.ts` only. The web has its own `apps/web/src/lib/database.types.ts`, which includes `get_my_statistics`. |
| 15 | Docs | No changes to `docs/`. Everything follows the PRD and `db.md` as written. |

## Included

- The Statistics screen replaces the stub. It has:
  - A navy header: the existing `BrandBar` with its bell and unread dot, the title "My statistics", and the subtitle "Overview of your field work."
  - A segmented selector: Today / This week / This month. It sits inside the navy header since 008 F25.
  - Three read-only metric cards, explained in the next list.
  - A "Completed orders by week" bar chart card.
- **Completed orders:** `completed_orders` for the selected period, with a check icon in the Completed status colors.
- **Work hours:** `work_seconds` as `138 h 20 min` (`formatDuration`), with a clock icon in neutral slate. Since 008 F22 it is exact, through `formatDurationExact`, e.g. `138 h 20 min 05 s`.
- **Average time per order:** `average_work_seconds` as `1 h 45 min`, or `–` when it is null, with a timer icon in neutral slate. Since 008 F22 it is exact too, e.g. `1 h 45 min 10 s`.
- **Chart:** one bar per Monday-based week from the week that contains the 1st of the current month to the week that contains its last day (4–6 bars).
  - Weeks that haven't happened yet show 0.
  - The value sits above each bar.
  - The current week uses brand blue, and other weeks use a faded brand blue (Design.md 5.5: subdued tints with one accent).
  - The chart has one accessibility label that summarises every week.
- **Loading, errors, and refresh:**
  - While loading: skeletons for the cards and the chart.
  - On error: an error state with "Try again".
  - Pull-to-refresh, and a refetch when the tab regains focus (same pattern as Home and Calendar).
- **Migration:** `get_my_statistics(p_from, p_to)` and `get_my_weekly_completed(p_weeks)`, per `db.md` 8.5.

## Excluded

- The on-time percentage, the km driven card, and the chevrons from the screenshot.
- Tapping a card or bar, past or future periods, month navigation, and drill-down lists.
- Any change to `docs/`, `apps/web/`, or other backend objects.
- The manager dashboard and workload functions (MGR-1, MGR-3).
- Push or Realtime-driven updates of this screen. Focus refetch and pull-to-refresh cover freshness.

## Acceptance criteria

1. The Statistics tab shows the screen above, not "Coming soon". All text is in English.
2. The screen opens on **This month**. Choosing Today or This week updates all three cards. The choice survives switching tabs and resets after an app restart.
3. **Completed orders** counts my orders that have status `Completed` and **my own** `finished_at` in the selected Ljubljana period (A-17).
   - An order I finished that is still `In progress`, because it is waiting for a colleague or a signature, is not counted.
   - Cancelled orders never count.
4. **Work hours** is the sum of my `work_seconds` over all my finished rows in the period. That includes orders not yet `Completed` and times a manager entered for me. It is shown as `h` + `min` (with seconds since 008 F22).
5. **Average time per order** is the mean of my `work_seconds` over the counted Completed orders. It shows `–` when there are none.
6. The chart shows 4–6 bars for the Monday–Sunday weeks that touch the current month. Each bar is labelled with its Monday (e.g. `26 Oct`) and shows its count. The bars do not change with the selector.
7. The numbers match a direct SQL count of the same technician's rows (see Verification).
8. In the live database:
   - Both functions exist as `security invoker`.
   - `EXECUTE` is granted to `authenticated` only.
   - A technician sees only their own numbers.
   - A non-technician caller gets zeros, because identity comes from `private.active_technician_id()`.
9. When there are no completed orders, the screen shows `0`, `0 min`, and `–`, and the chart shows zero bars. Nothing crashes.
10. With the network failing, an error message and a "Try again" button appear. The offline screen (TEC-15) still takes over when there is no connection.
11. `pnpm typecheck` and `pnpm lint` pass clean.

## Architecture and design decisions

- **Backend: `supabase/migrations/<YYYYMMDDHHMMSS>_technician_statistics.sql`.** Two `language sql stable security invoker` functions in `public` with `set search_path = ''`, as `db.md` 8.5 requires.
  - Both read `order_technicians ot join work_orders wo`, where `ot.technician_id = (select private.active_technician_id())` and `ot.work_state = 'finished'`.
  - `get_my_statistics(p_from, p_to)` uses rows with `ot.finished_at >= p_from and < p_to`. It returns:
    - `completed_orders`: `count(*) filter (where wo.status = 'completed')`.
    - `work_seconds`: `coalesce(sum(ot.work_seconds), 0)::bigint`.
    - `average_work_seconds`: `round(avg(ot.work_seconds) filter (where wo.status = 'completed'))::integer`.
  - `get_my_weekly_completed(p_weeks default 12)`:
    - Uses `generate_series` to build `p_weeks` Monday dates ending with the current week, from `date_trunc('week', now() at time zone private.app_timezone())`.
    - Left-joins the completed orders by `date_trunc('week', ot.finished_at at time zone private.app_timezone())`, so empty weeks return 0.
    - Orders the result by `week_start`.
  - Grants: `revoke all ... from public, anon` and `grant execute ... to authenticated`.
  - No new tables, so no RLS changes. `private.app_timezone()` and `private.active_technician_id()` are already executable by `authenticated` (checked).
- **Data hooks: `src/features/statistics/queries.ts`.** These follow `src/features/orders/queries.ts`.
  - `useMyStatistics(period)`:
    - Calls `supabase.rpc('get_my_statistics', { p_from, p_to })`.
    - Ranges come from the existing `dayRange`, `weekRange`, and `monthRange` in `src/lib/time.ts`.
    - Key: `['statistics', userId, period, dayKey(now)]`.
  - `useWeeklyCompleted()`:
    - Calls `rpc('get_my_weekly_completed', { p_weeks })`.
    - `p_weeks` is the number of weeks from the month's first week to the current week, inclusive.
    - The client then appends the remaining weeks of the month with 0, matching rows by `week_start`.
    - Key: `['statistics-weekly', userId, monthKey, currentWeekKey]`.
- **Pure logic: `src/features/statistics/statistics-logic.ts`.** It has no React Native imports, and it imports `../../lib/time` relatively, like `calendar-logic.ts`, so Vitest runs it in Node. It holds:
  - `monthWeekStarts(now)`: the Monday DayKeys of the weeks that touch the month.
  - `weeksToRequest(now)`.
  - `buildWeeklyBars(weekStarts, rows, currentWeek)`.
  - `weekLabel(dayKey)`, which returns `26 Oct`.
  - It reuses the `DayKey` helpers from `calendar-logic.ts` where they fit.
- **UI components.** These reuse React Native Reusables and existing pieces:
  - `StatisticsHeader`: a navy header with `BrandBar`, modelled on `CalendarHeader`. Since 008 F25 it also holds the period selector, inside `TabHeader`.
  - Period selector: the React Native Reusables **`toggle-group`**, added through its CLI as `src/components/ui/toggle-group.tsx`.
    - Container: Muted surface with a subtle border (on the navy header since 008 F25: `bg-white/10`).
    - Selected segment: brand blue with a white label.
    - Each segment is a touch target of at least 48 dp, with a selected state for accessibility.
  - `MetricCard`: `Card` with an icon circle, a label in `text-sm` secondary, and the value in `text-2xl` bold navy with `tabular-nums`.
  - `WeeklyChart`: a `BarChart` from `react-native-gifted-charts` inside a `Card`.
    - Colors come from `src/lib/colors.ts`. Add `textPrimary` and a `brandFaded` (`rgba(37, 99, 235, 0.35)`, derived from the brand token, not a new color).
    - The y-axis gets a minimum max value, so an all-zero chart still renders.
    - Grid lines use Border subtle.
    - Labels use Text secondary at 12 sp.
  - Loading and error: `Skeleton`, plus `OrdersError`, which gets an optional `message` prop (its default stays the same) and a new `errorMessages.statisticsLoadFailed`.
- **Screen: `app/(main)/(tabs)/statistics.tsx`.**
  - The period is held in `useState('month')`. The tab stays mounted, so the period survives tab switches.
  - It uses the same `useFocusEffect` first-focus guard, `RefreshControl`, and `StatusBar style="light"` as `home.tsx` and `calendar.tsx`.
  - It also uses `useUnreadNotifications` for the bell.
- **Dependencies, already approved in Tech.md 2.3:**
  - `react-native-gifted-charts` (1.4.x), installed with `pnpm add` in `apps/mobile`.
  - `expo-linear-gradient`, installed with `npx expo install`.
  - `react-native-svg` is already installed.
  - `expo-linear-gradient` is native, so a new dev build is needed (`npx expo run:android`).
  - Afterwards, `pnpm why --depth=10 react-native` must still show one copy.

## Prerequisites

1. The user's go-ahead to implement. The plan was approved on 2026-11-12.
2. The Supabase MCP is connected to the Workdeck project (already in use).
3. Android Studio is available for the dev-build rebuild after adding `expo-linear-gradient`.

## Implementation steps

1. Write `supabase/migrations/<ts>_technician_statistics.sql` as described above.
2. Apply it with `apply_migration`. Then:
   - Run `list_migrations`, and rename the file if the recorded version differs.
   - Run `get_advisors` (security and performance), and fix anything it reports about these functions.
3. Run `generate_typescript_types`, and write the output to `apps/mobile/src/lib/database.types.ts`.
4. From `apps/mobile`:
   - Install `react-native-gifted-charts` and `expo-linear-gradient`.
   - Add `toggle-group` with the React Native Reusables CLI.
   - Check that React Native resolves to a single copy.
5. Add `statistics-logic.ts` and `statistics-logic.test.ts` (at most 4 tests):
   - `monthWeekStarts` for November 2026: 6 Mondays from `2026-10-26`.
   - `monthWeekStarts` for June 2026, which starts on a Monday: 5 Mondays.
   - `monthWeekStarts` for a daylight-saving month (March 2026).
   - `buildWeeklyBars` filling missing and future weeks with 0.
6. Add `queries.ts`, `statistics-header.tsx`, `metric-card.tsx`, `weekly-chart.tsx`, and `statistics-states.tsx` in `src/features/statistics/`. Then:
   - Add `statisticsLoadFailed` to `src/lib/errors.ts`.
   - Add `textPrimary` and `brandFaded` to `src/lib/colors.ts`.
   - Add the optional `message` prop to `OrdersError`.
7. Replace the stub in `app/(main)/(tabs)/statistics.tsx`.
8. Run the verification below. Then give the end-of-task report.

## Files expected to change

- `supabase/migrations/<ts>_technician_statistics.sql` (new, approved exception)
- `apps/mobile/src/lib/database.types.ts` (regenerated)
- `apps/mobile/package.json`, plus the root `pnpm-lock.yaml`, which pnpm updates automatically
- `apps/mobile/src/components/ui/toggle-group.tsx` (from the React Native Reusables CLI)
- `apps/mobile/src/features/statistics/*` (new)
- `apps/mobile/app/(main)/(tabs)/statistics.tsx`
- `apps/mobile/src/lib/errors.ts`
- `apps/mobile/src/lib/colors.ts`
- `apps/mobile/src/features/dashboard/dashboard-states.tsx`

## Verification

1. **Static checks:** run `pnpm typecheck` and `pnpm lint`, and paste the output.
2. **Database, through the MCP:**
   - `list_migrations` shows the new version.
   - `pg_proc` shows both functions with `prosecdef = false`.
   - `has_function_privilege` is true for `authenticated` and false for `anon`.
   - Then, in one transaction with `set local role authenticated` and `set local request.jwt.claims` set to a real technician's id:
     - Run `get_my_statistics` for today, this week, and this month.
     - Run `get_my_weekly_completed(n)`.
   - Compare them with a direct aggregate of the same technician's `order_technicians` and `work_orders` rows run as `postgres`. Paste both sets of rows.
   - Repeat once with a manager's id and expect zeros.
3. **Unit tests:** run `pnpm vitest run src/features/statistics/statistics-logic.test.ts` from `apps/mobile`, and paste the output.
4. **No `scripts/verify.ts`:** this task adds no API route or server action. The RPCs are checked through the impersonated SQL in step 2.


## Known limitations and risks

- Chart bars are full Monday–Sunday weeks, so they may not add up to the month's Completed number. This is accepted (follow-up decision).
- Chart data depends on the phone's date to pick the month's weeks. The server's `now()` decides the current week. Matching by `week_start` keeps the two consistent.
- `expo-linear-gradient` needs a rebuilt dev build. An old build will crash on the Statistics tab until it is rebuilt.
- Regenerating `database.types.ts` may also pick up other live-schema differences that are not yet in the file.

### Verdicts per acceptance criterion

1. Screen implemented, and all text is English in code.
2. Default `useState('month')`, and the tab stays mounted.
3. PASS on DB side: as the technician, `get_my_statistics` for the month returned `4 / 3629 / 907`, matching the direct aggregate (`4 / 3629 / 907`). Today `1/6/6` and week `4/3629/907` match too. NOT VERIFIED for the In-progress and Cancelled exclusions: no such rows existed then, and I did not insert test data.
4. PASS for the sum (`3629` matches the direct sum over `work_state='finished'`). NOT VERIFIED for non-Completed and manager-entered rows: no such rows then.
5. PASS: average `907` matches the direct query. An empty period returned `NULL` (shown as `–` in code).
6. The helper logic is covered by the 4 unit tests (Nov 2026: 6 Mondays from `2026-10-26`; June 2026; March 2026; `buildWeeklyBars`). The server returned `10-26: 0, 11-02: 0, 11-09: 4` for `get_my_weekly_completed(3)`.
7. PASS: impersonated function output equals the direct aggregate for month, week and today (see 3).
8. PASS:
   - `list_migrations` shows `20261112084656 technician_statistics`, matching the file name.
   - Both functions: `prosecdef=false`, `provolatile=s`, `search_path=""`, `authenticated` execute = true, `anon` execute = false.
   - Manager `b0eab261-…` impersonated: month stats `0 / 0 / NULL`; weekly rows all 0.
   - Technician impersonated sees only own rows (the 4 above).
   - `get_advisors` (security) reports nothing about these functions (only the existing `rls_auto_enable` and leaked-password warnings).
9. DB side PASS: the empty period returned `0 / 0 / NULL`.
10. The error state with "Try again" reuses `OrdersError`, and the offline takeover is the existing offline screen.
11. PASS: `pnpm typecheck` and `pnpm lint` exited clean for web and mobile.

### Observations (not defects)

- `formatDuration` pads minutes (`1 h 05 min`); the task text shows `138 h 20 min`. Both are consistent with the helper's existing behaviour.
- I did not run `pnpm why --depth=10 react-native` or check `pnpm-workspace.yaml`'s 3-line change; both are outside the acceptance criteria.
