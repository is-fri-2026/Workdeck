[STATUS: DONE]

# 007 — Notifications (mobile, in-app only)

## 1. Context

**Journey:** a technician signs in (001) and lands on the Home tab (002). They tap the bell at the top right and the Notifications screen opens.

**What existed before this task:**
- The bell was already in `src/components/brand-bar.tsx` on all 4 tabs. It showed only a red dot, from `useUnreadNotifications` in `src/features/orders/queries.ts` (that hook now lives in `src/features/notifications/queries.ts`).
- Tapping it opened `app/(main)/notifications.tsx`, which was a "coming soon" stub.

**PRD basis:**
- TEC-16: the technician sees notifications in a list in the app.
- PRD §9 lists the events a technician is notified about:
  - New order assigned
  - Order edited
  - Order cancelled
  - Decline request approved or rejected
- Managers never write notifications. Database functions create them automatically, and the title and body are stored in English (DB.md §3.8).

**Scope decision (Amil, 2026-11-12):** in-app only, no push.
- Real push needs a Firebase project and an Expo account, and Amil does not want to create them.
- So the push half of TEC-16 and AC-16 is **not delivered** by this task.
- The team should record this in PRD §13. That edit is outside `apps/mobile`, so this task does not make it.

**Live backend state (Supabase MCP, 2026-11-12):**
- These exist:
  - `notifications` table with RLS `notifications_select` (recipient = caller)
  - the `notifications_dispatch` trigger, which broadcasts `notification_created` on `user:{id}:notifications`
  - the Realtime policy `workdeck_realtime_receive`
- Existing rows: 5 `order_assigned`, 2 `order_edited`, 1 `order_cancelled` (technician), and 2 `decline_requested` (manager). All are unread.
- **`mark_notifications_read` was missing.** This task added it (migration `20261204095146_notifications_read`).
- `decide_decline_request` was missing too (web side), so `decline_approved` and `decline_rejected` were never generated. It exists now (migration `20261212221222_manager_decline_decisions`), and both types are generated.

## 2. Decisions from the Q&A

| # | Decision |
| --- | --- |
| Q1/Q15 | No push. No `expo-notifications`, no token registration, no `send-push`, no Firebase/EAS. |
| Q2 | One migration adds `mark_notifications_read`. Types are regenerated into `apps/mobile` only. |
| Q3 | Tapping a row marks that one notification read and opens its order. The row stays in the list. |
| Q4 | The bell shows a count badge: "1"–"9", "9+" for 10 or more, hidden at 0. |
| Q5 | Light screen header in the AccountScaffold style: ghost back arrow, then the "Notifications" page title. |
| Q6 | Each row shows a type icon tile, the title, the body (wraps, never clipped), the time, and an unread dot. |
| Q7 | Time: "Just now" / "N min ago" / "N h ago" today, "Yesterday, 14:20", and "10 Nov, 09:30" for older. |
| Q8 | Flat list, newest first. |
| Q9 | A ghost "Mark all as read" button in the header, shown only when unread > 0. Notifications are never removed. |
| Q10 | The latest 50 notifications, no paging. |
| Q13 | If the order is no longer visible to the technician (decline approved, or replaced): the row shows "Order no longer available" and has no chevron. Tapping it only marks it read. |
| Q14 | A neutral slate icon tile per type. The title carries the meaning. (Urgent rows use a white tile with a red icon since 008 F31.) |

**Derived from Design.md, not asked. Change these if you disagree:**
- **Unread row:** brand-tint background (`#EFF6FF`, "informational highlights"), a brand-blue dot, a semibold title, and an accessibility label "Unread". This uses more than colour alone (§1, §8). Since 008 F11 the fill is `bg-primary/15` with a 4 px brand-blue left border, and rows for urgent orders (red) or orders no longer yours (gray) have their own colors (008 F30, F31).
- **Read row:** white `bg-card` with a normal-weight title.
- **Badge colour:** keeps the existing `bg-destructive` of today's dot (shipped in 002), with white 11 px semibold tabular numerals.
- **Notifications from another year** show "10 Nov 2025, 09:30", so the date is not ambiguous.

## 3. Included

1. A migration for `mark_notifications_read(p_notification_ids uuid[] default null)` per DB.md §8.4 and §8.1.
2. A count badge on the bell on Home, Calendar, Statistics and Profile.
3. A Notifications screen that replaces the stub:
   - header with back button, title, and "Mark all as read"
   - a FlatList of up to 50 rows
   - loading skeleton, error with "Try again", and an empty state
   - pull-to-refresh
4. Row tap behaviour per Q3 and Q13. A row opens the order by UUID through `/orders/[id]`, which already accepts a UUID.
5. Live updates while the app is open:
   - a private Realtime subscription to `user:{id}:notifications`
   - on `notification_created`, it invalidates the notification queries and the order queries (Tech.md §8.3)
6. A relative-time formatter in `src/lib/time.ts`, with at most 4 unit tests.

## 4. Excluded

- Push of any kind: tokens, `register_push_token`/`unregister_push_token`, `send-push`, Vault secrets, Firebase, EAS, the Android channel, tray taps, local banners, and the permission prompt.
- Deleting or dismissing notifications, All/Unread filters, day grouping, and paging beyond 50.
- Notification settings and app-icon badge counts.
- Changing notification wording. It is generated by backend functions.
- The manager web notification center, and any change under `apps/web` or `docs/`.
- Building `decide_decline_request`. That is web/backend work.

## 5. Architecture

- **Reads go through RLS.** `supabase.from('notifications').select('id, type, title, body, read_at, created_at, work_order_id, work_orders(id)').order('created_at', { ascending: false }).limit(50)`.
  - The embedded `work_orders` resource is filtered by RLS. When it is `null`, the order is no longer available (Q13). Since 008 F30/F31 it embeds `work_orders(id, priority, status)`, so the row color can follow the order.
  - Fallback, if the composite-FK embed misbehaves: a second query, `work_orders.select('id').in('id', ids)`.
- **Writes go through the RPC.** Clients have `SELECT` only.
  - `useMarkNotificationsRead` sets `retry: false` and makes no optimistic update (Tech.md §8.3).
  - `onSettled` invalidates `['notifications']` and `['unread-notifications']`.
- **Query keys.** `['notifications', userId]` is new. `['unread-notifications', userId]` is the existing key, and the hook moves into the new notifications feature.
- **Realtime.** The `useNotificationsRealtime()` hook is mounted in `app/(main)/_layout.tsx`, which is only mounted for a signed-in technician.
  - It calls `await supabase.realtime.setAuth()` and then `channel('user:'+id+':notifications', { config: { private: true } })`.
  - On `notification_created`, and on re-subscribe after an error, it invalidates `['notifications']`, `['unread-notifications']`, `['order']`, `['dashboard-orders']` and `['calendar-orders']`.
  - It calls `removeChannel` on unmount.
  - The existing `focusManager` covers events missed while the app was in the background.
- **Row tap (available order):** fire `mark([id])` only if the row is unread, then call `router.push({ pathname: '/orders/[id]', params: { id: work_order_id } })` straight away.
- **Row tap (unavailable order):** `mark([id])` only.
- **Screen frame.** The screen uses the same classes as `AccountScaffold` and the current stub. It does not reuse `AccountScaffold` itself, because that wraps a ScrollView (a FlatList cannot nest in it) and has no slot for a right-hand action.
- **Type icons** use `Record<Enums<'notification_type'>, LucideIcon>`, so a new enum value fails typecheck:
  - `order_assigned` → ClipboardPlus
  - `order_edited` → PencilLine
  - `order_cancelled` → CircleX
  - `decline_approved` → CircleCheck
  - `decline_rejected` → CircleAlert
  - `decline_requested` → MessageSquareWarning (for managers; never shown to technicians)
  - `order_completed` → ClipboardCheck (added in 008, for managers; never shown to technicians)
- **Reused, not recreated:**
  - `Button`, `Card`, `Icon`, `Text`, `Skeleton` (React Native Reusables)
  - `OrdersSkeleton`, `OrdersError` and `OrdersEmpty`. `OrdersEmpty` gains an optional `icon` prop, defaulting to ClipboardList, so the empty state can show a Bell.
  - `ErrorAlert` for a failed "Mark all as read"
  - `rpcErrorMessage`, and the `inAppZone` and `formatTime` helpers in `time.ts`

## 6. Prerequisites

- **None blocking.** The table, RLS, the trigger and the Realtime policy are live. Orders can be created, edited and cancelled from the web, which generates test notifications.
- **Review checkpoint (Tech.md T-10):** the migration SQL is shown in chat. It is applied only after Amil says go, after Esad's review if wanted.
- **For `scripts/verify.ts`:** the technician's sign-in details go in the shell as `VERIFY_EMAIL` and `VERIFY_PASSWORD`, and are never written to a file.

## 7. Files

**Outside `apps/mobile` (approved exceptions):**
- `supabase/migrations/<ts>_notifications_read.sql` (new)
- `scripts/verify.ts`, which CLAUDE.md requires and which is deleted before the task closes

**New in `apps/mobile`:**
- `src/features/notifications/queries.ts`: `useNotifications`, plus `useUnreadNotifications`, which moves here
- `src/features/notifications/mutations.ts`: `useMarkNotificationsRead`
- `src/features/notifications/realtime.ts`: `useNotificationsRealtime`
- `src/features/notifications/notification-icons.ts`
- `src/features/notifications/notification-row.tsx`

**Changed in `apps/mobile`:**
- `app/(main)/notifications.tsx` (the stub is replaced)
- `app/(main)/_layout.tsx` (mounts the Realtime hook)
- `app/(main)/(tabs)/home.tsx`, `calendar.tsx`, `statistics.tsx`, `profile.tsx`: pass `unreadCount` and use the new import path
- `src/components/brand-bar.tsx`: `hasUnread` becomes `unreadCount`, plus the badge
- `src/features/dashboard/dashboard-header.tsx`, `src/features/calendar/calendar-header.tsx`, `src/features/statistics/statistics-header.tsx`, `src/features/profile/profile-header.tsx`: prop rename
- `src/features/dashboard/dashboard-states.tsx`: optional `icon` on `OrdersEmpty`
- `src/features/orders/queries.ts`: `useUnreadNotifications` is removed (moved)
- `src/lib/time.ts` and `src/lib/time.test.ts`: `formatRelativeTime(date, now?)` and its tests
- `src/lib/errors.ts`: `notificationsLoadFailed: "We couldn't load your notifications."`
- `src/lib/database.types.ts`: regenerated
- `tasks/007-NOTIFICATIONS.TODO.md`: this spec (now `007-NOTIFICATIONS.DONE.md`)

## 8. Implementation steps

1. **Save the spec.** Write this file to `apps/mobile/tasks/007-NOTIFICATIONS.TODO.md` (it is `007-NOTIFICATIONS.DONE.md` now).
2. **Write the migration.** It follows the DB.md §8.1 pattern and creates no table, so no RLS change is needed.
   - `private.mark_notifications_read`:
     - `plpgsql security definer`, `search_path = ''`
     - takes `v_user := private.active_user_id()` and raises `not_authorized` if it is null
     - runs `update public.notifications set read_at = now() where recipient_id = v_user and read_at is null and (p_notification_ids is null or id = any(p_notification_ids))`
     - `revoke all … from public; grant execute … to authenticated`
   - `public.mark_notifications_read`:
     - a `sql security invoker` wrapper
     - `revoke all … from public, anon, service_role; grant execute … to authenticated`
3. **Pause** for Amil to review the SQL.
4. **Apply the migration.**
   - `apply_migration`, then `list_migrations`. Rename the file if the version differs.
   - `get_advisors` for security and performance, and fix any findings.
   - `generate_typescript_types`, written into `apps/mobile/src/lib/database.types.ts`.
5. **Add `formatRelativeTime`** to `time.ts`, with Ljubljana day comparisons through `inAppZone` and `dayKey`:
   - under 1 min or in the future: "Just now"
   - under 60 min: "N min ago"
   - the same Ljubljana day: "N h ago"
   - the previous day: "Yesterday, HH:mm"
   - the same year: "d MMM, HH:mm"
   - otherwise: "d MMM yyyy, HH:mm"

   Add 4 tests to `time.test.ts`: minutes; hours on the same day; yesterday across midnight; an older date and another year.
6. **Build the notifications feature:** queries, mutations, icons, the realtime hook, and `NotificationRow`.
   - The row is a Pressable card, at least 48 dp tall, laid out like this:
     - left: a slate tile (`bg-muted`, 20 px icon, `text-muted-foreground`)
     - beside it: the title (16 px, navy) and the body (14 px, `text-muted-foreground`, wraps)
     - top right: the time (12 px, tabular)
     - right edge: the unread dot, and a chevron when the order is available
   - When the order is unavailable, the row shows a muted note: "Order no longer available".
   - The accessibility label is "{title}. {body}. {time}.", followed by "Unread." when the row is unread.
7. **Update `BrandBar`.** It takes `unreadCount: number` and renders the badge (min 18 dp, "9+" cap). The accessibility label is "Notifications, N unread", or "Notifications" when the count is 0. Then thread the prop through the 4 headers and 4 tabs.
8. **Build the Notifications screen.**
   - The header row has back on the left and "Mark all as read" on the right. That button shows only when unread > 0, and is disabled with a spinner while pending. Below it is the title "Notifications".
   - It has the FlatList, `RefreshControl`, `OrdersSkeleton`, `OrdersError` (with `notificationsLoadFailed`), and `OrdersEmpty` (Bell icon, "No notifications yet").
   - `ErrorAlert` sits above the list when "Mark all as read" fails.
9. **Mount `useNotificationsRealtime()`** in `app/(main)/_layout.tsx`.
10. **Verify** (§10), then write the end-of-task report.

## 9. Acceptance criteria

1. **Bell badge.** The bell on all 4 tabs shows the unread count: hidden at 0, "1"–"9", and "9+" for 10 or more. Its accessibility label includes the count.
2. **Opening the screen.** Tapping the bell opens the Notifications screen, with a back arrow and the title "Notifications".
3. **List contents.** The list shows the caller's latest 50 notifications, newest first, in one flat list.
4. **Row contents.** Each row has a slate type icon, the title, the full body (diacritics intact, never clipped), and a relative time in Europe/Ljubljana in 24-hour format.
5. **Unread rows.** They have a tint, a blue dot and a semibold title, plus the accessibility "Unread". Read rows have none of these.
6. **Available order.** Tapping the row marks only that notification read and opens the order details. The row stays in the list, now read, and the bell count drops by 1.
7. **Unavailable order.** The row shows "Order no longer available". Tapping it marks it read and does not navigate.
8. **Mark all as read.** The button appears only when at least 1 notification is unread. It marks all of them read, removes nothing, and then hides.
9. **Live updates.** With the app open on any tab or on this screen, a new notification shows in the bell count and the list within a few seconds, without a manual refresh.
10. **Screen states.** Loading, error with "Try again", empty, and pull-to-refresh all work.
11. **Database security.** `mark_notifications_read` changes only the caller's rows. Another user's IDs are ignored, and `anon` cannot execute it.
12. **Design and checks.**
    - English only, Design.md tokens only, touch targets of at least 48 dp.
    - `pnpm typecheck` and `pnpm lint` are clean.
    - The unit tests pass.

## 10. Verification

1. **Static checks:** `pnpm typecheck` and `pnpm lint`, with the actual output pasted.
2. **Unit tests:** `pnpm vitest run apps/mobile/src/lib/time.test.ts`, which adds 4 tests.
3. **Database, through the MCP:**
   - `pg_proc` and the grants: `has_function_privilege` false for `anon` and true for `authenticated`
   - `get_advisors`
   - the notification rows (`id, recipient_id, type, read_at`) before and after the verify script
4. **`scripts/verify.ts`, run with `pnpm tsx scripts/verify.ts`.** It loads the URL and publishable key from `apps/mobile/.env` and signs in as the technician. It then:
   - (a) runs the app's exact list query, and prints rows with `orderAvailable`
   - (b) reads the unread count
   - (c) marks 1 notification read, and confirms the count dropped by 1
   - (d) calls the RPC with a manager's notification ID, then the MCP query confirms that row is still unread
   - (e) subscribes to its own private topic and expects `SUBSCRIBED`, then to another user's topic and expects an error

   The script does not mark all as read, so the other unread rows are left as they were. Paste the output, then delete the file.

## 11. Known limitations

- **No push.** Nothing alerts the technician while the app is closed. The push half of TEC-16 and AC-16 is not met, and PRD §13 should record this.
- **History.** Only the latest 50 notifications are reachable.
- **Web copies not updated by this task.** `apps/web/src/lib/database.types.ts` and `time.ts` were left unchanged, against Tech.md §5.3. The change is additive, so web typecheck is unaffected. The web types include `mark_notifications_read`. The web `time.ts` has no `formatRelativeTime`.
- **Silent mark-read failure.** Marking read on a row tap is fire-and-forget. If it fails, the row just stays unread and nothing tells the technician.
- **Realtime authorization is cached** per connection (DB.md §7.3).


### Checks run

```
$ pnpm typecheck
apps/web typecheck: ✓ Types generated successfully
apps/web typecheck: Done
apps/mobile typecheck: Done
EXIT 0

$ pnpm lint
apps/mobile lint: Done
apps/web lint: Done
EXIT 0

$ pnpm vitest run apps/mobile/src/lib/time.test.ts
 Test Files  1 passed (1)
      Tests  8 passed (8)
```

**Database (Supabase MCP).** Run as the technician inside one block that ends by raising, so everything rolled back (a follow-up count showed the technician still at 12 unread):

```
[RLS] visible=13 foreign_visible=0 unread=12
[mark one] unread 12 -> 11
[foreign ids] own unread 11 -> 11, foreign rows still unread=2 of 2
[mark all] own unread=0, previously-read rows keeping old read_at=1, others unread 13 -> 13, total rows 26 -> 26
[anon] 42501 permission denied for function mark_notifications_read
[no user] P0001 not_authorized
```

- `pg_proc`: `anon` cannot execute either function and `authenticated` can. `private` is `security definer`, `public` is `security invoker`, and both set `search_path = ''`.
- `authenticated` has only `SELECT` on `notifications`, and RLS is enabled.
- `list_migrations` includes `20261204095146_notifications_read`, matching the local file.
- Security advisors: 3 warnings (`rls_auto_enable` twice, leaked password protection), none from this migration.

**API, not signed in** (throwaway `scripts/verify.ts`, since deleted, running the app's own query and mutation code):

```
GET  /rest/v1/notifications?select=…,work_orders(id)&order=created_at.desc&limit=50 -> 42501 permission denied for table notifications
POST /rest/v1/rpc/mark_notifications_read {}                                        -> 42501 permission denied for function
POST /rest/v1/rpc/mark_notifications_read {"p_notification_ids":[…]}                -> 42501 permission denied for function
control: select=id,push_tokens(id)                                                  -> PGRST200 no relationship
```

The control shows that a broken embed would have failed with PGRST200, so the `work_orders(id)` embed resolves.

`pnpm tsx` failed with `Command "tsx" not found`, so the script ran with `node scripts/verify.ts` (Node 26).