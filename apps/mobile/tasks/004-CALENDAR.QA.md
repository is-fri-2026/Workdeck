[STATUS: TODO]

# 004 — Calendar (technician weekly calendar)

## Context

PRD **TEC-4**: a technician views their own orders in a weekly calendar. The Calendar tab currently shows a "Coming soon" placeholder (`apps/mobile/app/(main)/(tabs)/calendar.tsx`).

Here is the user journey. The technician signs in (001) and lands on Home (002). They open the Calendar tab and see the current week (Mon–Sun) with today selected and that day's orders as a timeline. The month button at the top right opens a picker where they choose a month and then a day in it. The layout comes from the prototype screenshot, which is in Slovenian. All text is in English, styling uses the `docs/Design.md` tokens, and components come from React Native Reusables.

Sources: PRD TEC-4 and A-17 (`Europe/Ljubljana`, weeks start Monday). Tech.md §8.3 (TanStack Query), §8.4 (a custom Mon–Sun weekly view built from RNR and date-fns, T-6) and §11 (time helpers). Design.md §2, §3, §5.2, §6.1 and §8.

## Decisions (15 questions, 2026-11-11)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Week strip | **Mon–Sun, 7 days**, which matches Tech.md §8.4 |
| 2 | Picker flow | One dialog with two steps: a **month grid** (‹ year ›), then that month's **day grid**. Tapping a day closes the dialog and jumps to that week |
| 3 | Week navigation | **Picker only.** No swipe and no arrows on the strip |
| 4 | Back to today | A **"Today" button in the picker** |
| 5 | Orders shown | All of my orders **except Cancelled**, the same rule as Home |
| 6 | Card content | Status badge, duration, job title, client name, address, chevron, **plus** a Priority badge (Urgent/High only) and "Needs your response" |
| 7 | Card tap | **Expands like Home** with "Show route" and "Task details". One card is expanded at a time |
| 8 | Duration format | Design.md format (`2 h 00 min`, `1 h 30 min`, `45 min`) through the existing `formatDuration` |
| 9 | Header | Same top bar as Home: logo, "Workdeck" and the bell with its unread dot. No tagline, greeting or stats |
| 10 | Title | "Calendar" |
| 11 | Day dots | A dot under each day with ≥1 order, **in the strip and in the picker's day grid** |
| 12 | Breaks | Not shown. Orders only |
| 13 | Range | **Previous, current and next calendar year** (today that is 2025–2027) |
| 14 | Refresh | Same as Home: pull-to-refresh, plus a refetch when the tab regains focus |
| 15 | Return state | **Keep the last selected day** across tab switches until the app restarts |

## Included

- The Calendar tab screen, replacing the placeholder.
- **Navy header:**
  - A brand bar with the logo, "Workdeck" and the bell, which opens `/notifications` and shows the unread dot.
  - A title row with "Calendar" and a month button, e.g. `November 2026 ▾`, showing the month and year of the selected day.
  - A week strip of Mon…Sun chips, each with the short weekday (`Mon`), the day number and a dot. The selected chip has a brand-blue fill with white text, and today (when not selected) has an outline. Tapping a chip selects that day.
- **Day timeline** for the selected day, sorted by `scheduled_start`. Each row has a left column with the start time (bold) and end time (muted), a rail with a dot, and the card. All times are 24-hour with tabular numerals.
- **Order card** following decisions 6–8. Show route is hidden on Completed orders, as on Home. Changing the day collapses any expanded card.
- **Month picker dialog:**
  - **Step 1:** a `‹ 2026 ›` header whose arrows are disabled at the range bounds, and a 3×4 grid of months with the selected day's month highlighted and the current month marked.
  - **Step 2:** a "‹ Months" back control, the `November 2026` title, a Mo–Su header row and a Monday-first day grid with dots, the selected day highlighted and today marked.
  - A "Today" button in both steps. Tapping a day, or Today, selects it and closes the dialog. Closing without a choice keeps the current selection. The dialog opens on step 1 at the selected day's year.
- **States:** loading skeleton, error with "Try again", and an empty day showing "No work orders on this day". All reuse the Home components.
- **Refresh:** pull-to-refresh and a refetch on focus. Order-details mutations also invalidate the calendar queries.

## Excluded

- Swipe or arrow navigation between weeks, and hiding weekends.
- Breaks on the timeline (MGR-15 is the web manager calendar).
- Category colour or icon, order code and description on the card.
- Accepting or declining from the calendar, which stays in order details (003).
- Month or agenda views, and creating, dragging or editing entries.
- The prototype's tagline.
- Realtime subscriptions and polling.
- Any DB schema, migration, RLS, Edge Function, web app or `docs/` change. No new dependencies.
- Keeping the selected day after an app restart.

## Acceptance criteria

1. When the Calendar tab opens, the strip shows the current Mon–Sun week with today selected, and the list shows today's non-cancelled orders sorted by start time.
2. A dot appears under a day only if I have ≥1 non-cancelled order that day (Ljubljana time).
3. Tapping a day chip shows that day's orders. An empty day shows "No work orders on this day".
4. Each card shows the status badge, the duration in Design.md format, job title, client name, address and a chevron. Urgent or High orders show the priority badge, and a pending confirmation shows "Needs your response". Cancelled orders never appear.
5. Tapping a card expands it to show "Task details", which opens `/orders/[order_code]`, and "Show route", which opens Google Maps and is hidden for Completed orders. Tapping the same card, another card or a different day collapses it.
6. The month button shows the selected day's month. Picker step 1 leads to step 2, and choosing a day jumps the strip to that week with the day selected and updates the button label.
7. The year arrows stop at the previous and next year.
8. The picker's day grid shows dots for the days in that month that have orders.
9. "Today" returns to today's week and day from any month.
10. Switching tabs and coming back keeps the selected day. Pull-to-refresh and returning from order details refresh the list.
11. An order starting at 00:30 Ljubljana time appears on that Ljubljana day whatever the phone's time zone. Weeks run Monday to Sunday, including the weeks when daylight saving time changes.
12. The Home tab looks and behaves exactly as before the shared-component refactor.
13. `pnpm typecheck` and `pnpm lint` pass clean, and the 4 new unit tests pass.

## Architecture and design decisions

- **Week query (one request per visible week).** A direct table select under RLS, following `useTodayOrders` in `src/features/orders/queries.ts`:
  - Selects `ORDER_COLUMNS + estimated_minutes` from `work_orders`, with `.eq('order_technicians.technician_id', userId)`.
  - Filters `scheduled_start` to `weekRange()`, which is `[Mon 00:00, next Mon 00:00)` in Ljubljana, adds `.neq('status','cancelled')`, and orders by `scheduled_start`.
  - The key is `['calendar-orders', userId, 'week', weekStartKey]`.
  - Rows are grouped by Ljubljana day key on the client to build both the strip dots and the day list, so tapping another day in the same week needs no request.
- **Picker dots query.** Selects `scheduled_start` only, over `monthRange()` with the same filters. The key is `['calendar-orders', userId, 'month', 'yyyy-MM']`, and it is enabled only while step 2 is visible.
- **Invalidation.** The shared `invalidate` helper in `src/features/order-details/mutations.ts` also invalidates `['calendar-orders']`, so accepting or starting an order refreshes the calendar.
- **State.** `selectedDay` is a `'yyyy-MM-dd'` Ljubljana day key held in the tab screen's `useState`. Bottom tabs keep the screen mounted, which gives decision 15. String day keys avoid device time zone bugs.
- **Time helpers (`src/lib/time.ts`).** Add `weekRange`, `monthRange` and `formatMonthYear`; Tech.md §11 places the day, week and month ranges there. The web app has no `time.ts` yet, so there is nothing to sync now.
- **Pure calendar logic (`src/features/calendar/calendar-logic.ts`).** Contains `dayKeyToDate`, `weekDayKeys`, `monthGrid`, `groupByDay`, `pickerYears` and short weekday and day labels. It uses relative imports, like `dashboard-logic.ts`, so Vitest runs it without a config.
- **Reuse, not new components:**
  - RNR: `Card`, `Badge`, `Button`, `Dialog`, `Icon`, `Text`, `Skeleton`.
  - Order components: `StatusBadge`, `PriorityBadge` and `NeedsResponseBadge` (`src/features/orders/order-badges.tsx`).
  - Home states: `OrdersSkeleton`, `OrdersError` and `OrdersEmpty`. `OrdersEmpty` gets an optional `message` prop that defaults to the current text.
  - Helpers: `googleMapsDirectionsUrl`, `useUnreadNotifications`, `formatTime`, `formatDuration`, `dayKey` and `colors`.
- **Two refactors so Calendar and Home share code (no change to Home's behaviour):**
  - (a) Move the logo + bell row out of `DashboardHeader` into `src/components/brand-bar.tsx`.
  - (b) Move the "Show route / Task details" row out of `order-card.tsx` into `src/features/orders/order-card-actions.tsx`.
- **No calendar library** (T-6). RNR has no date-picker, so the picker is `Dialog` plus a grid of `Pressable`/`Button` cells.
- **Tokens:**
  - Header: `bg-navy`.
  - Selected chip and selected picker cell: `bg-primary` with white text.
  - Today marker: outline.
  - Dots: brand blue, or white on the selected chip.
  - Timeline rail: Border strong (`#CBD5E1`), with a brand-blue dot as in the prototype.
  - Icons: Lucide at 14–16 px for metadata (`Clock`, `Building2`, `MapPin`) and `ChevronRight`/`ChevronDown`.
- **Touch and accessibility:**
  - Strip chips, the month button, month cells and the arrows are at least 48 dp.
  - Chip labels read like "Wednesday, 11 November, 3 work orders" and carry the `selected` state.
  - The month button reads "Choose month and day. Showing November 2026".
  - The year arrows read "Previous year" and "Next year" and carry the `disabled` state.

## Files

New:
- `apps/mobile/tasks/004-CALENDAR.TODO.md` (this spec)
- `apps/mobile/src/features/calendar/calendar-logic.ts`, `calendar-logic.test.ts`
- `apps/mobile/src/features/calendar/queries.ts`
- `apps/mobile/src/features/calendar/calendar-header.tsx`, `week-strip.tsx`, `day-timeline.tsx`, `calendar-order-card.tsx`, `month-picker-dialog.tsx`
- `apps/mobile/src/components/brand-bar.tsx`
- `apps/mobile/src/features/orders/order-card-actions.tsx`

Modified:
- `apps/mobile/app/(main)/(tabs)/calendar.tsx` (placeholder replaced by the screen)
- `apps/mobile/src/lib/time.ts`, `time.test.ts`
- `apps/mobile/src/features/orders/queries.ts` (exports `ORDER_COLUMNS`)
- `apps/mobile/src/features/order-details/mutations.ts` (one extra invalidation)
- `apps/mobile/src/features/dashboard/dashboard-header.tsx`, `order-card.tsx`, `dashboard-states.tsx` (refactors only)

## Implementation steps

0. Save this spec to `apps/mobile/tasks/004-CALENDAR.TODO.md`.
1. **`time.ts`:** add `weekRange`, `monthRange` and `formatMonthYear`. Add **1 test**: the DST weeks are 167 h (week of 2026-03-29) and 169 h (week of 2026-10-25), and a Sunday input maps to the previous Monday.
2. **`calendar-logic.ts`:** add the pure helpers. Add **3 tests**: `weekDayKeys` across a month boundary; `monthGrid(2026, Nov)` has 6 leading blanks and 6 rows; `groupByDay` puts `2026-11-10T23:30Z` on `2026-11-11` (the Ljubljana midnight boundary).
3. **Queries:** export `ORDER_COLUMNS`, then add `useWeekOrders(weekStartKey)`, `useMonthOrderDays(monthKey, enabled)` and the `CalendarOrder` type.
4. **`mutations.ts`:** invalidate `['calendar-orders']`.
5. **Refactors:** add `brand-bar.tsx` and `order-card-actions.tsx`, wire them into `DashboardHeader` and `OrderCard`, and add the `message` prop to `OrdersEmpty`.
6. **Calendar components:** header, week strip, day timeline, order card and month picker dialog.
7. **Screen `calendar.tsx`:**
   - State: `selectedDay`, `expandedId` and `pickerOpen`.
   - The week query feeds `groupByDay`, which drives the strip dots and the day list.
   - Refetch on focus (skipping the first focus), pull-to-refresh, and a light `StatusBar` while focused.
8. Run the checks, gather the live evidence and write the end-of-task report.

## Prerequisites

- **P1. Prior tasks are in the code:** 001 (sign-in), 002 (Home) and 003 (order details at `/orders/[id]`). 003 is in QA, and "Task details" depends on it.
- **P2. Test data for QA.** A read-only check on 2026-11-11 found:
  - Amilko Tabakovic (`amil.tabak@gmail.com`): 8 orders, all on 10–12 Nov 2026, one of them cancelled.
  - Tomaž Horvat: 2 orders on 10 Nov.

  Navigation QA needs these orders for the QA technician:
  - one in another week of November 2026
  - one in December 2026
  - one on a Sunday
  - one starting between 00:00 and 01:00 Ljubljana time
  - at least one Urgent or High order, and one still awaiting my confirmation

  This task makes no database writes. You add these orders, or you explicitly approve me inserting them through the Supabase MCP.
- **P3.** The development build is installed on the phone. There are no new native packages, so a JS reload is enough.

## Verification

1. **Static checks:** `pnpm typecheck` and `pnpm lint`, with the actual output pasted.
2. **Unit tests:** `pnpm vitest run src/lib/time.test.ts src/features/calendar/calendar-logic.test.ts`, run from `apps/mobile`. That is 4 new tests.
3. **Live evidence:**
   - The task has no DB writes, API route or server action, so there is no `scripts/verify.ts`, which would also sit outside `/mobile`.
   - Instead, I run a SELECT through the Supabase MCP that mirrors the week query for the QA technician's current week (Ljubljana), and paste the rows as the expected list for the on-camera QA.
   - The MCP runs as `postgres`, so this doesn't exercise RLS. The calendar uses the same RLS path as Home.
4. **Manual QA:** a numbered checklist in the end-of-task report covering AC 1–12, including a Home regression pass and a phone set to a non-CET time zone for AC 11.

## Known limitations (expected)

- On 360 dp phones, the picker's day cells fill the dialog width at about 44 dp, slightly under the 48 dp target.
- The selected day resets to today after the app restarts.
- There is no realtime. A manager's changes show on focus, pull-to-refresh or remount.
- The strip dots are hidden while a newly picked week is loading.

## Manual QA

Review result: no FAIL. Static checks and unit tests are clean. The Calendar tab has no UI evidence in this review, so every behavioural criterion is MANUAL.

Evidence run:
- `pnpm typecheck` (`tsc --noEmit`): clean, no output.
- `pnpm lint` (`expo lint`): clean, no output.
- `pnpm vitest run src/lib/time.test.ts src/features/calendar/calendar-logic.test.ts`: 2 files, 7 tests passed (4 new: DST week ranges, `weekDayKeys`, `monthGrid`, `groupByDay` midnight boundary). Covers the logic behind AC 11 and 13.
- Supabase MCP SELECT, orders joined to technicians from 2026-10-01. Runs as `postgres`, so RLS is not exercised. Expected week 9–15 Nov for amil.tabak@gmail.com (WO-00005 is cancelled and must not appear):
  - Tue 10 Nov: WO-00001 07:00 completed; WO-00002 08:30 urgent, scheduled; WO-00003 11:00 in progress; WO-00004 14:00 high, waiting, confirmation pending
  - Wed 11 Nov: WO-00007 08:00 completed; WO-00009 21:31 completed
  - Thu 12 Nov: WO-00008 09:00 waiting, confirmation pending
  - Dots expected under Tue, Wed and Thu only.

Verdicts: AC 1–12 MANUAL. AC 13 PASS (typecheck, lint and the 7 vitest tests above). AC 11's DST and midnight logic is unit-tested, but the on-phone check stays manual.

Prerequisite gap (P2): the database has no order in another November week, in December, on a Sunday, or starting between 00:00 and 01:00 Ljubljana. AC 6, 8, 9 and 11 can't be fully exercised until those are added. I made no DB writes.

Steps (sign in as amil.tabak@gmail.com; today is Wed 11 Nov 2026):
1. Open the Calendar tab. Expected: title "Calendar", month button "November 2026", Mon 9–Sun 15 strip with Wed 11 selected (blue fill), dots under Tue, Wed and Thu, and two cards in the list (08:00 and 21:31). (AC 1, 2)
2. Tap Tue 10. Expected: four cards at 07:00, 08:30, 11:00 and 14:00, and no cancelled order. Tap Fri 13. Expected: "No work orders on this day". (AC 3, 4)
3. On Tue 10, check the cards. Expected: each shows the status badge, duration (`1 h 00 min`, `2 h 00 min`), job title, client, address and chevron. WO-00002 has an Urgent badge, WO-00004 has High plus "Needs your response", and WO-00001 has no priority badge. (AC 4)
4. Tap WO-00002. Expected: "Show route" and "Task details" appear. Tap WO-00003. Expected: WO-00002 collapses. Tap WO-00003 again. Expected: it collapses. (AC 5)
5. Expand WO-00001 (Completed). Expected: only "Task details". Expand WO-00002, tap "Task details". Expected: the order details screen opens. Tap "Show route" on another card. Expected: Google Maps opens with the address. (AC 5)
6. Expand a card, then tap another day chip. Expected: nothing is expanded on the new day. (AC 5)
7. Tap the month button. Expected: step 1 with "2026" and ‹ ›, November highlighted, and the current month marked. Tap "Nov". Expected: step 2 titled "November 2026", Mo–Su header, dots on 10, 11 and 12, and 11 highlighted. (AC 6, 8)
8. Tap "Months", then step the year with ‹ twice. Expected: it stops at 2025 and the ‹ arrow is disabled. Step forward with › three times. Expected: it stops at 2027 and the › arrow is disabled. (AC 7)
9. In the picker, pick a day in another week with orders, once the extra test orders exist. Expected: the dialog closes, the strip jumps to that week with the day selected, and the month button shows that month. (AC 6)
10. Pick a December 2026 day. Expected: the button reads "December 2026". Reopen the picker and tap "Today", in step 1 and again in step 2. Expected: the dialog closes and the strip returns to Mon 9–Sun 15 with Wed 11 selected. (AC 9)
11. Select Tue 10, switch to Home, then back to Calendar. Expected: Tue 10 is still selected. (AC 10)
12. Pull down on the Calendar list. Expected: the spinner shows and the list reloads. Open an order, accept it or start work, then go back. Expected: the card reflects the new status without a manual refresh. (AC 10)
13. With test orders added (a Sunday, one starting 00:30 Ljubljana, one in a DST-change week): set the phone to a non-CET time zone (e.g. America/New_York) and reopen Calendar. Expected: the 00:30 order is on its Ljubljana day, the Sunday order sits at the end of its Mon–Sun week, and the times shown are Ljubljana times. (AC 11)
14. Open Home. Expected: logo, "Workdeck", bell with unread dot, greeting, date, three stat tiles, and order cards that expand to "Show route" and "Task details" (route hidden for Completed), unchanged from before. The empty text still reads "No work orders today". (AC 12)

Notes and uncertainties (not defects):
- The timeline rail uses `bg-input`. The spec calls for Border strong (`#CBD5E1`). I didn't check that the tokens match, so confirm the rail colour on screen.
- Refetch on return from order details depends on the nested focus event reaching the tab. This is the same pattern as Home, but it is only confirmed by step 12.
