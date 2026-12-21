[STATUS: DONE]

# 002 — Technician Dashboard (Home tab)

## Rules for the implementer

- Read `CLAUDE.md` first, then `docs/PRD.md`, `docs/Tech.md` (sections 5.3, 8, 11), `docs/db.md` (sections 3.4, 3.5, 4), and `docs/design.md`.
- Change only files inside `apps/mobile/`. The one approved exception is the root `pnpm-lock.yaml` update caused by installs.
- Do not commit, push, or merge.
- No migrations, RPCs, or Edge Functions. Everything reads through existing RLS.
- If something isn't in this spec or the PRD, stop and ask. Don't fill gaps yourself.
- Styling comes from `docs/design.md` tokens. Components come from React Native Reusables.
- Finish with the CLAUDE.md end-of-task report.

## Context

Task 001 (login) is done. A signed-in technician lands on `app/(main)/home.tsx`, which is a placeholder holding the app's only Sign out button. This task replaces it with the dashboard from the reference screenshot (Slovenian mock → English app): a navy header with greeting and today's stats, a list of today's assigned work orders, and a bottom tab bar.

**Journey:** technician signs in (001) → lands on the **Home** tab → sees greeting, date, today's stats, and today's orders.

**Current state (checked 2026-11-10):**

- `(main)` is a plain Stack.
- `Tabs` ships inside expo-router 58, so no navigation dependency is needed.
- `date-fns`, `@date-fns/tz`, and the FormatJS polyfills are not installed.
- `src/lib/time.ts` and `src/lib/labels.ts` don't exist.
- The live database has 0 work orders, and there is no `create_work_order` RPC yet.
- The RLS policies `work_orders_select`, `order_technicians_select`, and `notifications_select` already scope technician reads correctly.

## Decisions (from the planning interview)

| # | Topic | Decision |
|---|---|---|
| 1 | Tab bar | 4 tabs: Home (dashboard), Calendar, Statistics, Profile. The last three were "Coming soon" stubs here and are real tabs now (004, 005, 006). The bar shows icons only since 008 F34 |
| 2 | Sign out | Moves to the Profile tab stub |
| 3 | Order list | Today's orders (Europe/Ljubljana), Cancelled excluded, Completed kept, sorted by start time (since 008 F24: open orders first, then by priority, then by start time) |
| 4 | Stat tiles | Today: **Assigned** = list count, **Completed** = status Completed, **Open** = Assigned − Completed |
| 5 | Card image | Category icon tile in Design.md 2.4 category colors (no client logos in the data model). Since 008 F1 the tile shows the client's initials, and the category icon sits next to the job title |
| 6 | Badges | Status badge always. Priority badge only for Urgent/High |
| 7 | Show route (reworked 2026-11-10) | Buttons are hidden until a card is tapped. Tapping a card expands it (one at a time) and shows **Show route** (Google Maps link, PRD 10 URL) and **Task details**. Tapping again collapses it |
| 8 | Navigation (reworked 2026-11-10) | **Task details** opens the stub `orders/[id]` screen. A card tap only expands or collapses it. "View all" is hidden |
| 9 | Bell | Red dot when I have unread notifications. Tap opens a stub Notifications screen (a count badge and the real list since 007) |
| 10 | Greeting | "Good morning / Good afternoon / Good evening, {first name}!" by Ljubljana hour (05–11 / 12–17 / otherwise) |
| 11 | Refresh | Pull-to-refresh, plus refetch on app foreground (existing) and Home tab focus |
| 12 | My Pending confirmation | Order is listed with an extra "Needs your response" tag (Waiting colors). Expands like any other card |
| 13 | Shared files | Mobile `time.ts` / `labels.ts` only. Web copies are a follow-up for the web side (the web has its own `time.ts` and `labels.ts`, written separately and not synced with mobile's) |
| 14 | Dependencies | Install date libs, FormatJS polyfills, RN Reusables components. Lockfile change OK |

**Start route target rule: removed (2026-11-10).** `pickRouteOrder` and its unit test are deleted. Every card can expand, so no eligibility rule applies.

**Logos (2026-11-10):** the supplied transparent logo is used for `android-icon-foreground.png`, `android-icon-monochrome.png` (alpha silhouette), `splash-icon.png`, and the in-app `Logo` component (`assets/images/logo.png`). The white-background logo is used for `icon.png`.

## Included

- `(main)` restructured into a Stack holding a `(tabs)` group plus stub screens `orders/[id]` and `notifications`.
- Home dashboard:
  - **Header** on Deep navy `#0F172A`, extending under a light status bar. It holds the existing `Logo` and the "Workdeck" wordmark, the bell (unread dot), and an initials avatar (Design 6.2: initials on neutral slate, no photos). Tapping the avatar opens the Profile tab. (The avatar was removed in Rework 3.)
  - Greeting with first name, plus today's long date ("Monday, 10 November 2026").
  - **3 stat tiles** on the navy header: bold tabular values, muted labels ("Assigned", "Completed", "Open"). Since 008 F19, Assigned is a blue tile and Completed a green tile with white labels.
  - **"Assigned work orders (N)"** section with order cards. The heading reads "Today's work orders (N)" since 008 F2. Each card shows the category tile, client name, address (1 line), status badge, an Urgent/High priority badge, the "Needs your response" tag, a wrench icon with job title, the description (1 line, when present), a chevron, a calendar icon with the time range "08:30 – 10:30", and, only while the card is expanded, two buttons side by side: **Show route** (primary, navigation icon) and **Task details** (outline).
  - Loading skeletons, an empty state ("No work orders today"), and an error state with "Try again".
- Profile tab stub showing the initials avatar, full name, and **Sign out** (same behavior as the current placeholder). Replaced by 006.
- Calendar and Statistics tab stubs ("Coming soon"). Replaced by 004 and 005.
- `orders/[id]` stub showing the order code (passed as a route param) and "Order details are coming soon", with a back button. Replaced by 003.
- `notifications` stub showing "Notifications are coming soon", with a back button. Replaced by 007.
- Prerequisites: `time.ts`, `labels.ts`, Hermes Intl polyfills, and semantic color tokens.

## Excluded

- Accept/decline (TEC-2/3) and start/finish/break.
- Order details (TEC-5) and the in-app map and route (TEC-6).
- The full order list and "View all".
- The notification list and mark-as-read (TEC-16), push, and Realtime subscriptions.
- Calendar/Statistics/Profile features (TEC-4/13/14).
- Client logos.
- A tag for my "Decline requested" state. Such orders show the status badge only.
- Dark mode.
- Web copies of shared files.
- Any migration or RPC.

## Acceptance criteria

1. After sign-in (and the 001 password change, if needed), the app opens on the Home tab. The tab bar shows Home, Calendar, Statistics, and Profile (icons only since 008 F34; each tab keeps its name as its accessibility label). Home is active in Brand blue `#2563EB`.
2. The greeting uses the first word of `full_name` and the correct time-of-day phrase for Europe/Ljubljana. The date reads like "Monday, 10 November 2026".
3. The list shows only orders assigned to me whose `scheduled_start` falls in today's Ljubljana day `[00:00, next 00:00)`, excluding Cancelled, sorted ascending (Home orders open orders first and by priority since 008 F24). Other technicians' orders and other days' orders never appear (AC-2).
4. The tiles show Assigned = N (same as the section title), Completed = count with status Completed, and Open = N − Completed. With the test data: **4 / 1 / 3**.
5. Each card shows a status badge using the Design 2.2 colors and English label. Urgent/High orders also show a priority badge with its icon (Design 2.3). Normal/Low show none.
6. An order where my confirmation is `pending` shows "Needs your response" (Waiting colors, text label).
7. No card shows buttons until it is tapped. Tapping a card expands it and shows **Show route** and **Task details**. Only one card is expanded at a time, and tapping the card again collapses it. **Show route** opens `https://www.google.com/maps/dir/?api=1&destination=<encodeURIComponent(address)>&travelmode=driving` (no `dir_action`).
8. Times use 24-hour format with tabular numerals ("08:30 – 10:30"). Addresses with č, ć, š, ž, đ render correctly in Inter.
9. **Task details** opens the `orders/[id]` stub showing that order's code. Back returns to Home.
10. The bell shows a red dot only when an unread notification exists, and its accessibility label says so. Tapping it opens the Notifications stub (a count badge and the real list since 007).
11. Pull-to-refresh refetches the orders and the unread state. Returning to the app or to the Home tab refetches.
12. With no orders today: tiles show 0/0/0 and an empty state appears. On a load failure: an error message and "Try again" appear. Offline still shows the existing full-screen message (AC-15).
13. Profile tab → Sign out returns to Sign-in (after a confirmation dialog since 006).
14. All text is English, and all colors come from the Design.md tokens (AC-19). `pnpm typecheck` and `pnpm lint` pass clean.

## Architecture and design decisions

**Routes** (groups don't change URLs, so the `/home` redirect in `app/index.tsx` still resolves):

```
app/(main)/_layout.tsx            Stack (headerShown false)
app/(main)/(tabs)/_layout.tsx     expo-router <Tabs> (built into expo-router 58, no new dependency)
app/(main)/(tabs)/home.tsx        dashboard (replaces app/(main)/home.tsx)
app/(main)/(tabs)/calendar.tsx    stub
app/(main)/(tabs)/statistics.tsx  stub
app/(main)/(tabs)/profile.tsx     stub + Sign out
app/(main)/orders/[id].tsx        stub. URL /orders/:id matches Tech.md 8.1, and it stays behind the existing (main) session guard
app/(main)/notifications.tsx      stub
```

Since then, `calendar.tsx`, `statistics.tsx` and `profile.tsx` are real screens (004–006), `orders/[id].tsx` became `orders/[id]/index.tsx` plus `orders/[id]/signature.tsx` (003), and `notifications.tsx` is the real list (007).

**Data** (TanStack Query, Tech.md 8.3, RLS only):

- Orders, query key `['dashboard-orders', userId, dayKey]`, from `work_orders` with an embedded `order_technicians!inner(confirmation, work_state)`. Filters: `.eq('order_technicians.technician_id', userId)`, `.gte/.lt('scheduled_start', range)`, `.neq('status','cancelled')`, `.order('scheduled_start')`. RLS already limits this to assigned orders and my own row.
- Unread, query key `['unread-notifications', userId]`, from `notifications` with `select('id', { count: 'exact', head: true }).is('read_at', null)` (RLS: recipient only).
- Tiles are derived on the client from the order list, so there are no extra queries.
- Reuse `useAuth()` from `src/features/auth/auth-provider.tsx` for `profile.id` / `profile.full_name` and `signOut`. Reuse `queryClient` from `src/lib/query-client.ts`, which already wires focus and online state.

**Files to create or modify (all in `apps/mobile/`):**

- `src/lib/time.ts`: `APP_TIME_ZONE = 'Europe/Ljubljana'`, `dayRange(date)` → `{ from, to }` as ISO, half-open, DST-safe through `@date-fns/tz`. Also `dayKey`, `formatTime`, `formatTimeRange`, and `formatLongDate`. Pure, with no React Native imports, so Vitest runs it in Node.
- `src/lib/labels.ts`: `Record<Enum, string>` for `order_status`, `order_priority`, and `order_category`, typed from `database.types.ts` so a new enum value fails typecheck (Tech.md 5.3).
- `src/lib/colors.ts`: hex constants for JS-only color props (tab bar tint, RefreshControl, ActivityIndicator). Values come from Design 2.1.
- `tailwind.config.js`: add `status-*`, `priority-*`, and `category-*` colors (`DEFAULT` = background, `foreground`), taken exactly from Design.md 2.2–2.4. `global.css` stays unchanged.
- `app/_layout.tsx`: add the 8 FormatJS polyfill imports as the very first imports, in the Tech.md section 11 order. Otherwise unchanged.
- `src/components/ui/{card,badge,avatar,skeleton}.tsx`: added through the RN Reusables CLI, not hand-written (Design 9.7).
- `src/features/orders/`, reusable by later order tasks:
  - `order-badges.tsx`: `StatusBadge`, `PriorityBadge`, `NeedsResponseBadge` on the RN Reusables Badge. Every badge carries a text label (Design 1, 5.2, 5.7).
  - `category-icon.tsx`: tile with a lucide icon. Service = Wrench, Installation = Drill, Breakdown = TriangleAlert, Inspection = Gauge, Administration = FileText. It has an accessibility label.
  - `google-maps.ts`: `googleMapsDirectionsUrl(address)`.
  - `queries.ts`: `useTodayOrders()` and `useUnreadNotifications()` (the unread hook moved to `src/features/notifications/queries.ts` in 007).
- `src/features/dashboard/`:
  - `dashboard-logic.ts` (pure): `greetingFor(date)`, `firstName(fullName)`, and `summarize(orders)`. `pickRouteOrder(orders)` was planned and removed on 2026-11-10, as the "Start route target rule" note says.
  - `dashboard-header.tsx`: navy header, bell, greeting, and tiles (the avatar was removed in Rework 3).
  - `order-card.tsx`: card that expands to **Show route** and **Task details**.
  - `dashboard-states.tsx`: skeleton, empty, and error states.
- `src/lib/errors.ts`: add `ordersLoadFailed: "We couldn't load your work orders."`.

**Design:** layout follows the screenshot, and all styling comes from Design.md tokens:

- Header: navy. Tiles use a translucent white fill. Values are white, bold, and tabular. Labels use Text muted `#94A3B8`.
- Cards: Surface `#FFFFFF`, `1px #E2E8F0` border, 10–12 px radius, and the resting shadow `0 1px 3px rgba(15,23,42,0.05)`.
- Type: Inter, which the expo-font plugin already loads. Page heading 24/700, section heading 18/600, body 14, metadata 12. Tabular numerals for counts and times.
- Icons: lucide, 14–16 px for metadata and 20–24 px for tab bar and header icons. Neutral icons are slate.
- Touch targets: 48 dp or more for the bell, cards, and the Show route button.
- Status bar: light while Home is focused, and dark elsewhere (existing default).

## Prerequisites

1. From `apps/mobile`: `npx expo install date-fns @date-fns/tz @formatjs/intl-getcanonicallocales @formatjs/intl-locale @formatjs/intl-pluralrules @formatjs/intl-numberformat @formatjs/intl-datetimeformat`. These are JS-only, so no native rebuild is needed (restart Metro with `-c`).
2. From `apps/mobile`: `npx @react-native-reusables/cli@latest add card badge avatar skeleton`. This adds `@rn-primitives/avatar`.
3. From `apps/mobile`: `pnpm add -D vitest`, for the ≤4 unit tests. There is no config and no `test` script (CLAUDE.md).
4. Insert the test data (below) through the Supabase MCP.

## Implementation steps

1. Install the prerequisites (1–3). Add the polyfill imports to `app/_layout.tsx`.
2. Write `time.ts`, `labels.ts`, `colors.ts`, and the tailwind tokens. Then `time.test.ts`.
3. Restructure the routes: create `(tabs)/_layout.tsx`, move `home.tsx`, add the 3 tab stubs, and move Sign out into `profile.tsx`.
4. Add the `orders/[id]` and `notifications` stubs to the `(main)` Stack.
5. Build `src/features/orders/` (badges, category icon, Maps URL, queries).
6. Build `src/features/dashboard/`: the logic, then `dashboard-logic.test.ts`, then the header, card, and states. Compose them in `(tabs)/home.tsx` with a ScrollView, RefreshControl, and `useFocusEffect` refetch.
7. Insert the test data. Run the RLS-simulated query and the static checks. Fix anything that fails.
8. Write the end-of-task report (CLAUDE.md format), including the cleanup SQL.

## Test data

All rows are in **Mercator** (`company_id 4a50b55f-bb0d-4787-8524-3c9b66021aab`). `created_by` is manager Jernej Lipovsek (`f96086ce-9ed5-4a04-867f-9d374f69f296`). Times are today in Europe/Ljubljana, built in SQL as `(date_trunc('day', now() at time zone 'Europe/Ljubljana') + time 'HH:MM') at time zone 'Europe/Ljubljana'`.

| Person | Profile ID |
|---|---|
| Marko Novak (technician under test) | `dac2205c-96be-4324-b992-bbaf4b590cbd` |
| Tomaž Horvat (second technician) | `d1792a1c-c559-4cba-8a57-1aadaa247642` |

`companies.next_order_number` was 1 when the data was inserted (2026-11-10). Order numbers 1–7 were used, then it was set to 8. (On 2026-12-18 it is 29, because later work created more orders.) Client names and addresses are fictitious and include diacritics.

| Code | Time | Status | Priority / Category | Assigned (state) | Expected for Marko |
|---|---|---|---|---|---|
| WO-00001 | 07:00–08:00 | Completed | Low / Installation | Marko (accepted, finished) | Listed, counts as Completed |
| WO-00002 | 08:30–10:30 | Scheduled | Urgent / Breakdown | Marko (accepted, not started) | Listed, Urgent badge, **Show route** when expanded |
| WO-00003 | 11:00–13:00 | In progress | Normal / Inspection | Marko (accepted, not started) + Tomaž (accepted, working) | Listed, In progress badge |
| WO-00004 | 14:00–16:00 | Waiting | High / Service | Marko (pending) | Listed, High badge, "Needs your response" |
| WO-00005 | 16:30–17:30 | Cancelled | Normal / Service | Marko (accepted) | Hidden |
| WO-00006 | 09:00–10:00 | Scheduled | Normal / Service | Tomaž only (accepted) | Hidden (RLS) |
| WO-00007 | tomorrow 08:00–09:00 | Scheduled | Normal / Service | Marko (accepted) | Hidden (not today) |

Plus one unread `order_assigned` notification for Marko on WO-00004, which drives the bell dot.

Rows must satisfy the table constraints in `docs/db.md` 3.4–3.5:

- Completed needs `started_at`, `finished_at`, `completed_at`, and `corrections_until`.
- In progress needs `started_at`.
- Cancelled needs `cancelled_at` and `cancelled_by`.
- The `work_state` fields must be consistent.
- Only one running clock per technician.

Known trigger side effects:

- `broadcast_order_change` sends Realtime events, which is harmless.
- `notifications_dispatch` only sends a Realtime event, because Marko has no push tokens, and its errors are swallowed.

Cleanup SQL for the report: delete Mercator orders 1–7 (this cascades to `order_technicians` and `notifications`) and reset `next_order_number` to 1.

## Verification (CLAUDE.md)

1. **Static checks:** `pnpm typecheck` and `pnpm lint` from the repo root. Paste the real output.
2. **Live evidence:** through the Supabase MCP, inside `begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"dac2205c-96be-4324-b992-bbaf4b590cbd","role":"authenticated"}', true); … rollback;`. Run the SQL equivalent of the dashboard order query and the unread count, and paste the rows. Expected: 4 orders (WO-00001..00004) and unread = 1. Also paste the raw inserted test rows. There is no API route or server action, so no `scripts/verify.ts`.
3. **Unit tests** (≤4, run with `pnpm vitest run <file>` from `apps/mobile`):
   - `src/lib/time.test.ts`: `dayRange` on the spring-forward day (2026-03-29, 23 h) and the fall-back day (2026-10-25, 25 h).
   - `src/features/dashboard/dashboard-logic.test.ts`: `greetingFor` boundaries (04:59/05:00/11:59/12:00/17:59/18:00 Ljubljana). A `pickRouteOrder` test was planned and dropped with the function on 2026-11-10.

## Anticipated known limitations

- The "today" range, greeting, and date are computed at render time. If the app sits open across midnight or a greeting boundary, they update on the next refetch or re-render, not exactly on the minute.
- Web copies of `time.ts`, `labels.ts`, and the status/priority/category tokens (Tech.md 5.3) are not created by this task. That is a follow-up for the web side. The web has its own `time.ts` and `labels.ts`, written separately.
- Vitest was added as a devDependency of `apps/mobile` rather than the root (Tech.md 5.2 says root), to respect the /mobile-only rule. It is now in the root `devDependencies` as well.
- No push. Realtime was out of scope here, so a newly assigned order appeared only on refresh or focus. Since 007, a Realtime notification event also refreshes the order list.
- Test rows bypass the RPC layer, which didn't exist yet (the technician RPCs came with 003). They respect every table constraint, but `refresh_order_status` did not produce them.

## Rework log (2026-11-10)

- **F1 resolved:** the test data was inserted through the Supabase MCP and assigned to **Amilko Tabakovic** (`b6e21fc1-8ed8-4418-b4d0-f69c1a600397`, `amil.tabak@gmail.com`) instead of Marko Novak. WO-00001..00007 exist in Mercator, with one unread `order_assigned` notification on WO-00004, and `next_order_number = 8`.
- **Spec change:** Start route is replaced by tap-to-expand with **Show route** and **Task details** (Decisions 7 and 8; AC 6, 7, 9).
- **Logos replaced** in `apps/mobile/assets/images/`: `icon.png`, `android-icon-foreground.png`, `android-icon-monochrome.png`, `splash-icon.png`, `logo.png`. `android-icon-background.png` is unchanged. The `Logo` component now renders `logo.png`.

## Checks run

- `pnpm typecheck`: web and mobile "Done", no errors.
- `pnpm lint`: web and mobile "Done", no output.
- `pnpm vitest run src/lib/time.test.ts src/features/dashboard/dashboard-logic.test.ts` (from `apps/mobile`): 2 files, 3 tests passed (`dayRange` on both DST days, `greetingFor` boundaries).
- Supabase MCP, as Amilko under RLS (`set local role authenticated`, JWT sub = Amilko): the dashboard query returned WO-00001 (07:00 completed/low), WO-00002 (08:30 scheduled/urgent), WO-00003 (11:00 in_progress/normal), WO-00004 (14:00 waiting/high, confirmation pending). `unread = 1`. Visible work orders in total: 6 (WO-00006 is hidden).
- Cleanup SQL: `delete from work_orders where company_id = '4a50b55f-bb0d-4787-8524-3c9b66021aab' and order_number between 1 and 7; update companies set next_order_number = 1 where id = '4a50b55f-bb0d-4787-8524-3c9b66021aab';`

## Known limitations

- **Show route** appears on every expanded card except Completed ones, including Waiting (pending) orders (Rework 3 hides it on Completed). The request said buttons appear when a task is clicked and did not say to limit them. Tell me if pending orders should hide it.
- Web copies of `time.ts`, `labels.ts`, and the tokens are still a follow-up (Tech.md 5.3). The web has its own `time.ts` and `labels.ts`, not synced with mobile's.
- No push. A new order appears on refresh or focus, or when a Realtime notification event arrives (007).
- Test rows bypass the RPC layer, which did not exist yet. The technician RPCs exist now (003).

## Rework 3 (2026-11-10)

- The header avatar button is removed (the Profile tab covers it). The bell now sits at the far right. This supersedes the avatar mention in the Included section and the avatar-to-Profile behavior.
- An expanded card for a **Completed** order shows only **Task details**, spanning the full card width. Other statuses still show **Show route** + **Task details**.
- Checks: `pnpm typecheck` and `pnpm lint` clean for web and mobile; vitest 2 files, 3 tests passed.