# 013 — Manager Dashboard Workload

| | |
| --- | --- |
| **Status** | TODO |
| **Date** | 2026-12-13 |
| **App** | Web (manager) |
| **Requirements** | MGR-3, A-46 (amended), A-84 (new) |
| **Prototype** | None. The card replaces the "Technician workload / Coming soon" placeholder on the dashboard and follows `docs/design.md` 5.5. |

## 1. Goal

Show the manager how busy each technician is today, so they can decide who should get a new work order.

Today MGR-3 is delivered only in the calendar's technician column (A-65). The dashboard has a reserved card, `WorkloadPlaceholder` in [dashboard/page.tsx](apps/web/src/app/(manager)/dashboard/page.tsx), which shows "Coming soon" (A-46). This task fills that card.

- One row per active technician: initials avatar, name, specializations, availability (A-11), and today's scheduled hours and order count.
- Least loaded first, so the best candidate for a new order is at the top.
- A row opens the technician's profile, where New work order already preselects that technician (A-47).

Out of scope: the technician picker in the order form, the calendar, a separate `/workload` page, other periods than today, and free or remaining hours.

## 2. Conflicts with the current docs

- MGR-3 says the workload is "Delivered in the calendar's technician column for the visible range (A-65)". It needs to name the dashboard as well.
- A-46 says the workload section "is left for a later task". It needs an amendment that points to A-84.
- No conflict with `docs/design.md` 5.5: the card shows plain values, with no percentage score and no capacity bar.

## 3. Confirmed decisions (add to PRD section 13 as A-84)

Confirmed with the user on 2026-12-13.

| ID | Topic | Decision |
| --- | --- | --- |
| A-84 | Dashboard workload | The dashboard's Technician workload card lists every active technician with the initials avatar, name, specializations and availability (A-11), plus today's scheduled hours and order count, such as `5 h 30 min` and `3 orders` (MGR-3). Today means midnight to midnight in Ljubljana (A-17), with no period switch. It counts `waiting`, `scheduled` and `in_progress` orders that start today, whatever the technician's confirmation, so completed and cancelled orders drop out during the day. An order with several technicians counts in full for each of them. The values come from `get_technician_workload`, so they match the calendar's technician column for the same day. Rows are sorted by scheduled minutes, then by order count, both ascending, then by name. A row opens the technician's profile. There is no percentage score, no capacity bar, and no free-hours value. |

## 4. How the workload is calculated

No database change. The existing RPC `get_technician_workload(p_from, p_to)` in [20261129144916_manager_calendar.sql](supabase/migrations/20261129144916_manager_calendar.sql) already does the work:

- `scheduled_minutes` is the sum of `estimated_minutes` over the technician's orders (through `order_technicians`) whose status is `waiting`, `scheduled` or `in_progress` and whose `scheduled_start` falls in the range.
- `order_count` is the number of those orders.
- A technician without such an order has no row. The page fills in 0.

All technicians share the company's working hours, and absences are not in the MVP (A-11). A free-hours value would therefore sort exactly like scheduled hours and add no information, which is one reason it was left out.

## 5. Implementation

### Step 1: Documentation

- `docs/PRD.md`:
  - MGR-3: add "and on the dashboard for today (A-84)".
  - A-46: add "Amended on 2026-12-13: the workload section is built, see A-84."
  - Section 13: add a new block, "The decisions below come from the scoping of the dashboard workload (`apps/web/tasks/013-MANAGER-WORKLOAD`), confirmed on 2026-12-13.", with A-84 from section 3.
- `docs/db.md`, the `get_technician_workload` row (around line 1568): add "Also used by the dashboard workload card (A-84)."

### Step 2: Dashboard data

In [dashboard/page.tsx](apps/web/src/app/(manager)/dashboard/page.tsx), add two calls to the existing `Promise.all`:

- `supabase.rpc("get_team_technicians", { p_day_from: todayRange.from, p_day_to: todayRange.to, p_limit: 50 })` returns name, specializations and availability for the active technicians in one call. The limit follows `TECHNICIAN_LIMIT = 50` in [calendar/page.tsx](apps/web/src/app/(manager)/calendar/page.tsx#L33).
- `supabase.rpc("get_technician_workload", { p_from: todayRange.from, p_to: todayRange.to })`.

Then:

- Throw on errors the same way as the other calls on the page, for example `Could not load the workload: …`.
- Add a small `workloadRows(technicians, workload)` in the same file, like the existing `statusSplit`. It merges the two results, fills in 0, and sorts as in A-84.
- Replace `<WorkloadPlaceholder />` with `<TechnicianWorkloadCard rows={…} calendarHref={`/calendar?view=day&date=${today}`} />`. Delete `WorkloadPlaceholder` and the `UsersRound` import if nothing else uses it.
- The existing `profiles` query for `CreateOrderSheet` stays as it is.

### Step 3: Card component

New server component `apps/web/src/components/manager/technician-workload-card.tsx`, modeled on [active-orders-card.tsx](apps/web/src/components/manager/active-orders-card.tsx):

- **Header:** `UsersRound` icon on `bg-brand-tint`, the title "Technician workload", the subtitle "Scheduled hours and open orders today.", and an outline `ButtonLink` "Calendar" with `ChevronRight` that opens today's Day view.
- **Row:** a `Link` to `/team/<id>`.
  - Left: `UserAvatar`, the name (semibold, truncated), the specializations (xs, muted, truncated, or "No specializations"), and `AvailabilityBadge`.
  - Right: `formatDuration(minutes * 60)` in bold `tabular-nums`, with `pluralize(count, "order")` below it in xs muted text. With no orders, only "No orders" in muted text.
- **List:** rows separated by `divide-y`. The list scrolls inside the card when there are many technicians (`max-h` with `overflow-y-auto`).
- **No technicians:** `EmptyState` "No active technicians" with a link to `/team`.
- **Footer note**, like `CardNote` on the dashboard: "Waiting, scheduled and in-progress orders that start today."

Reuse `SURFACE` from [styles.ts](apps/web/src/components/admin/styles.ts), `UserAvatar`, `EmptyState`, `ButtonLink`, `AvailabilityBadge` from [availability-badge.tsx](apps/web/src/components/manager/availability-badge.tsx), `formatDuration` from [time.ts](apps/web/src/lib/time.ts) and `pluralize` from [labels.ts](apps/web/src/lib/labels.ts). No new tokens, libraries or dependencies.

### Files

- `docs/PRD.md`, `docs/db.md`
- `apps/web/src/app/(manager)/dashboard/page.tsx`
- `apps/web/src/components/manager/technician-workload-card.tsx` (new)

No migration, server action or API route.

## 6. Verification

1. `pnpm typecheck` and `pnpm lint`, with the real output.
2. Database through the Supabase MCP: a read-only `select` with the same aggregation as the RPC for the demo company and today in Ljubljana. Left join the active technicians, so those without orders show 0, and sort as on the card. Paste the rows. The RPC itself cannot be called through the MCP, because `managed_company_id()` needs a signed-in manager.
3. No `scripts/verify.ts`, because there is no server action or API route. No unit tests, because the merge and sort are glue code.
4. Manual QA:
   1. Open the dashboard. The card lists every active technician, and the numbers match the SQL rows and the calendar's technician column in today's Day view.
   2. Assign a technician to an order that starts today. After a reload, their hours and order count go up, and they move down the list.
   3. Finish that order on the technician's behalf (A-83). After a reload, the order no longer counts.
   4. Click a row. The technician's profile opens.
   5. Click "Calendar". Today's Day view opens.
   6. Narrow the window below 1280 px. The card moves below Active work orders.

## 7. Known limitations

- An order that started yesterday and is still `in_progress` does not count today, because the count uses `scheduled_start`. The calendar works the same way.
- An order in progress counts its full estimate, not only the time that is left.
- All technicians share the company's working hours, and absences are not in the MVP (A-11).

## Manual QA

Reviewed on 2026-12-13. Static checks, the database rule, the Ljubljana day range and the display strings were verified. The steps below cover what only a human can confirm. Use the Mercator company (5 active technicians). Do steps 1–2 before you create any test order.

1. Sign in as an active Mercator manager and open `/dashboard`. Expected: next to Active work orders there is a card with a `UsersRound` icon on a light-blue tile, the title "Technician workload", the subtitle "Scheduled hours and open orders today." and an outline "Calendar ›" button. It has one row per active technician (5 rows). Each row shows the initials avatar, the name, the specializations separated by commas, and the availability badge. The footer reads "Waiting, scheduled and in-progress orders that start today." There is no percentage, no bar and no free-hours value. At review time no technician had an open order today, so every row showed only "No orders", in name order: Aleš Vidmar, Amilko Tabakovic, Andrej Zupan, Marko Novak, Simon Golob.
2. Click "Calendar". Expected: `/calendar?view=day&date=<today>` opens in the Day view. Each technician's hours and order count in the technician column match their row on the dashboard card.
3. Create a work order that starts today, with a 1 h 30 min estimate, assigned to Marko Novak, so its status is Waiting or Scheduled. Reload the dashboard. Expected: Marko's row shows **1 h 30 min** in bold and "1 order" below it, and he is now the last row. Today's Day view in the calendar shows the same values for him.
4. Edit that order and add Simon Golob as a second technician. Reload. Expected: Marko and Simon both show "1 h 30 min" and "1 order", because the full estimate counts for each of them. They are the last two rows, Marko Novak above Simon Golob.
5. Create two more orders that start today, 45 min each, both assigned to Andrej Zupan. Reload. Expected: Andrej shows "1 h 30 min" and "2 orders", and he is the very last row, below Marko and Simon (same hours, more orders).
6. Cancel one of Andrej's two orders. Reload. Expected: Andrej shows "45 min" and "1 order", and he moves above Marko and Simon.
7. Open the order from step 3. Finish work on behalf of Marko and Simon (A-83) until the order is Completed. Reload. Expected: Marko and Simon go back to "No orders" and move to the top of the list, in name order among the other technicians with no orders.
8. Click any row. Expected: that technician's profile (`/team/<id>`) opens.
9. Narrow the browser window below 1280 px. Expected: the workload card moves below Active work orders at full width. Long names and specializations are cut off with "…" and do not overflow the row.
10. Sign in as the Telemach manager (a company with no active technicians) and open `/dashboard`. Expected: the card shows "No active technicians", the text "Technicians you add on the Team page appear here." and an "Open Team" button. The button opens `/team`.
11. Clean up: cancel the remaining test orders from steps 3–5.
