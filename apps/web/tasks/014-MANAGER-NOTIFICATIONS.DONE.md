# 014 — Manager Notification Center

| | |
| --- | --- |
| **Status** | TODO |
| **Date** | 2026-12-14 |
| **App** | Web (manager), one line on mobile |
| **Requirements** | MGR-17, AC-16, A-85, A-86 |
| **Prototype** | None. The layout follows `docs/Design.md`. |

## 1. Goal

The bell in the manager header ([notifications-bell.tsx](apps/web/src/components/manager/notifications-bell.tsx)) always says "No notifications yet.", although the database already sends notifications to managers. The manager should see them and receive new ones live:

- `decline_requested`: a technician asks to decline an order. Already sent by `request_decline`. 6 unread rows exist on 2026-12-14.
- `order_completed`: an order becomes `Completed` through a technician's action. Sent once per order, not for each technician. Nothing is sent when a manager completes the order (finish on behalf).

Clicking a notification opens its order in the details panel on `/orders?order=<id>`, for both types.

## 2. Conflicts with the current repo and docs

- **Migrations missing locally.** Two migrations were applied to the remote database on 2026-12-14 (with mobile task 008, F29), but their files are not in `supabase/migrations/`:
  - `20261214123845_notifications_order_completed_part1_enum` adds `order_completed` to `notification_type`.
  - `20261214123943_notifications_order_completed_part2_functions` adds `private.notify_order_completed(p_order_id)`. It sends "Work order completed" to the company's active managers with the body `WO-00042 · <job title> · 14 Dec, 09:00`. It also replaces three technician writes:
    - `finish_work` sends on the last Finish.
    - `record_signature` sends only on the change from `in_progress` to `completed`.
    - `record_no_signature` sends the same way, on the technician path only.

    `finish_work_on_behalf` and the manager path of `record_no_signature` send nothing, and a correction in the 1-hour window sends nothing.

  This already matches the decisions in section 3, so **no new SQL is applied**. The files are only added to the repo.
- **PRD.** The migrations cite "PRD 9, A-85", which the local PRD does not have. Section 9 has no row for this event. A-83 says nobody is notified because section 9 lists no such event.
- **Generated types.** `database.types.ts` in both apps lacks `order_completed`. Once they are regenerated, mobile typecheck fails until `notification-icons.ts` has an icon for it, because that map is a `Record`.
- **Branch.** The work is done on `feat/workload-and-fixes`, without fetching `origin/main`. If main already carries these files or A-85, expect a merge conflict in `docs/PRD.md` and `docs/db.md`.

## 3. Confirmed decisions (add to PRD section 13 as A-85 and A-86)

| ID | Topic | Decision |
| --- | --- | --- |
| A-85 | Order completed notification | The company's active managers get "Work order completed" when an order becomes `Completed` through a technician's action. That action is the last Finish, or the signature or no-signature reason that closes an order where everyone has finished. The body is `WO-00042 · <job title> · 14 Dec, 09:00`. It is sent once per order: with several technicians, only the change of the whole order to `Completed` counts, not each Finish. A completion caused by a manager sends nothing: finishing on a technician's behalf, or a manager's no-signature reason. Corrections in the 1-hour window send nothing. |
| A-86 | Manager notification center | The bell in the manager header shows the unread count and opens the latest 20 notifications, newest first. Each row has an icon, title, body and time. Unread rows follow `docs/Design.md` section 5.9. New notifications appear without a page reload (AC-16). Clicking a row marks it as read and opens its order in the details panel on `/orders?order=<id>`, for a decline request and for a completed order. "Mark all as read" marks every notification as read. With none, the list says "No notifications yet." |

## 4. Implementation

### Step 1: Migration files

Add both files to `supabase/migrations/` with the same versions and names. Copy the content exactly from `supabase_migrations.schema_migrations.statements`, read through the Supabase MCP:

- `20261214123845_notifications_order_completed_part1_enum.sql`
- `20261214123943_notifications_order_completed_part2_functions.sql`

Do not call `apply_migration`, because both are already applied.

### Step 2: Documentation

- **`docs/PRD.md`**
  - Section 9: add the row `Order completed by technicians (A-85) | Managers of the company`.
  - Section 13: add A-85 and A-86 from section 3, as a new table confirmed on 2026-12-14.
  - A-83: the last sentence becomes "Nobody is notified, even when this completes the order (A-85)."
- **`docs/db.md`**
  - 3.2: add `'order_completed'` to the `notification_type` block.
  - 5.1: add the SQL block of `private.notify_order_completed`.
  - 8.2: the rules for `finish_work_on_behalf` gain "Sends nothing, even when it completes the order (A-85)."
  - 8.3: the effects of `finish_work`, `record_signature` and `record_no_signature` gain the `order_completed` sending rules from section 2.
- **`docs/Tech.md` 7.4:** describe `NotificationsBell`:
  - the first list comes from the manager layout;
  - it joins `user:{user_id}:notifications`;
  - it merges the payloads in `lib/notifications.ts`;
  - the read state goes through a Server Action with `useOptimistic`, the same pattern as the calendar (7.5).

### Step 3: Types and mobile

- Regenerate the types through the Supabase MCP `generate_typescript_types` into `apps/web/src/lib/database.types.ts` and `apps/mobile/src/lib/database.types.ts`. The only expected difference is `order_completed`.
- In [notification-icons.ts](apps/mobile/src/features/notifications/notification-icons.ts), add `order_completed: ClipboardCheck, // sent to managers only`. Technicians never receive it.

### Step 4: `lib/notifications.ts`

New file `apps/web/src/lib/notifications.ts`, pure and with no `server-only` import:

- `ManagerNotification`: a `Pick` of `Tables<"notifications">` with `id, type, title, body, read_at, created_at, work_order_id`.
- `NOTIFICATION_LIMIT = 20` and `NOTIFICATION_COLUMNS`.
- `notificationPayloadSchema`: Zod for the `notification_created` payload (DB.md 7.2). A malformed payload is ignored.
- `mergeNotifications(server, live, limit)`: removes duplicates by `id`, with the server row winning because it carries `read_at`. Sorts by `created_at` descending, then cuts to the limit.
- `unreadCount(server, serverUnread, live)`: `serverUnread`, plus live items that are not in the server list.
- `markRead(view, ids | null)`: the optimistic reducer. `null` marks all.

Unit tests in `notifications.test.ts`, at most 3: dedupe and order, the unread count with live items, and `markRead` for one and for all.

### Step 5: Server Action

New file `apps/web/src/app/(manager)/notification-actions.ts` with `markNotificationsRead(ids: string[] | null)`. It follows the order in Tech.md 7.3:

1. `requireRole("manager")`.
2. Zod: `z.array(z.uuid()).max(NOTIFICATION_LIMIT).nullable()`.
3. `supabase.rpc("mark_notifications_read", { p_notification_ids })`.
4. Map any error with `errorMessage(rpcErrorCode(error))` from `lib/errors.ts`.
5. `revalidatePath("/", "layout")`.

It returns an `ActionResult`.

### Step 6: Layout and header

- In [layout.tsx](apps/web/src/app/(manager)/layout.tsx), read these in the same `Promise.all` as `companies`. RLS returns only the manager's own rows.
  - The latest 20 `notifications`, ordered by `created_at` descending.
  - The unread count, with `count: "exact", head: true` and `.is("read_at", null)`.
- Pass `userId`, the list and the unread count through [manager-header.tsx](apps/web/src/components/manager/manager-header.tsx) to `NotificationsBell`.

### Step 7: `NotificationsBell`

Rewrite [notifications-bell.tsx](apps/web/src/components/manager/notifications-bell.tsx):

- **Icons:** `Record<Enums<"notification_type">, LucideIcon>`, with the same icons as on mobile plus `order_completed: ClipboardCheck`. Typecheck then forces an icon for every type.
- **Realtime:** the same pattern as [manager-realtime.tsx](apps/web/src/components/manager/manager-realtime.tsx).
  - Call `setAuth()`, then join the private channel `user:${userId}:notifications`.
  - On `notification_created`, add the parsed payload to the `live` state.
  - On a repeated `SUBSCRIBED`, call `router.refresh()`.
- **State:** `view = mergeNotifications(...)` and `unreadCount(...)`. `useOptimistic(view, markRead)` shows the read state until the revalidated layout arrives.
- **Trigger:** the bell with a badge. It is brand blue with a white tabular count, reads `9+` above 9, and has `ring-navy`. The `aria-label` is "Notifications, N unread".
- **Content:** `w-96` with a scrolling maximum height.
  - **Header:** "Notifications", plus "Mark all as read" while anything is unread, as a `DropdownMenuItem` with `closeOnClick={false}`.
  - **Rows:** each row is a `DropdownMenuItem` with:
    - the icon on a `bg-muted` tile;
    - the title, bold when unread;
    - the body with `line-clamp-2`;
    - the time from `formatRelativeDateTime` in `lib/time.ts`, with `tabular-nums`.
  - **Unread rows:** `bg-primary/15 border-l-4 border-l-primary` and a brand blue dot (Design.md 5.9).
  - **Empty list:** "No notifications yet."
  - **Failed action:** one short line in the destructive color.
- **Row click:** if the row is unread, `startTransition` applies the optimistic read and calls `markNotificationsRead([id])`. Then `router.push("/orders?order=<work_order_id>")`.
  - [orders/page.tsx](apps/web/src/app/(manager)/orders/page.tsx) already opens the details panel from `order`.
  - For a decline request, the panel shows Approve decline and Reject decline (A-81).

Reuse `DropdownMenu*` from `components/ui/dropdown-menu.tsx`, `createClient` from `lib/supabase/client.ts`, and `requireRole` from `lib/auth.ts`.

## 5. Verification

1. Run `pnpm typecheck` and `pnpm lint` from the root, which cover both apps, and paste the real output.
2. Run `pnpm vitest run apps/web/src/lib/notifications.test.ts`.
3. Through the Supabase MCP:
   - `list_migrations` matches the local file versions;
   - the enum has `order_completed`;
   - the managers' `notifications` rows show `read_at` before and after a click.
4. Write one throwaway `scripts/verify.ts`:
   - sign in as a manager, with credentials from environment variables, never written in the file;
   - read notifications through RLS, own rows only;
   - call `mark_notifications_read` with one ID, then read again.

   Run it with `pnpm tsx scripts/verify.ts`, paste the output, delete the file. This leaves one real notification marked as read.
5. Manual QA:
   1. Sign in as a manager. The bell shows the existing unread decline requests.
   2. Click one. `/orders` opens with that order's details panel and Approve and Reject, and the badge drops by one.
   3. Click "Mark all as read". The badge disappears.
   4. On the mobile app, a technician requests a decline. The bell updates without a reload.
   5. On a two-technician order, the first Finish sends nothing. Completing the whole order sends one "Work order completed", and clicking it opens that order.
   6. A manager finishing on a technician's behalf sends nothing.

## 6. Known limitations

- The list shows the latest 20 notifications, and there is no "View all" page.
- A click opens `/orders?order=<id>` without the list filters that were set.

## Manual QA

From the review on 2026-12-14. Static checks, the migration files, the docs, RLS on the layout queries, the payload schema and the Realtime join were verified there. These steps need a person.

Data at review time:
- One manager of the company has 3 unread decline requests: WO-00017, WO-00006 and WO-00008.
- One manager has 3 read notifications, and one has none.
- No decline request is still pending on a Waiting or Scheduled order, so step 6 creates a new one.

1. Sign in to the web app as the manager with 3 unread notifications. Expected: the bell in the header has a brand blue badge with a white "3" and a navy ring. Its accessible name, in dev tools or a screen reader, is "Notifications, 3 unread".
2. Click the bell. Expected:
   - A panel about 384 px wide opens, with "Notifications" and "Mark all as read" at the top.
   - It has 3 rows, newest first: WO-00017, WO-00006, WO-00008.
   - Each row has an icon on a grey tile, the bold title "Decline requested", the body on at most two lines, and the date and time.
   - Unread rows have a light blue fill, a blue left border and a blue dot.
3. Click the WO-00006 row. Expected:
   - The panel closes, the address becomes `/orders?order=<id>`, and the details panel shows WO-00006.
   - The badge shows 2 at once, and still shows 2 after a page reload.
   - In the bell, the WO-00006 row is no longer bold, blue or dotted.
   - In Supabase (Table editor, `notifications`, filtered by this manager), only the WO-00006 row has `read_at` set.
4. With the WO-00006 panel still open, open the bell and click the WO-00017 row. Expected: the details panel switches to WO-00017, and the badge shows 1.
5. Open the bell and click "Mark all as read". Expected:
   - The panel stays open, every row loses the unread style, and "Mark all as read" disappears.
   - The badge disappears, and stays gone after a page reload.
6. Keep the web app open as a manager on the dashboard, with the bell closed. On the mobile app, sign in as a technician on a Waiting or Scheduled order of the same company, and request a decline with a reason. Expected:
   - Within a few seconds, without a reload, the badge goes up by one.
   - In the bell, "Decline requested" is the top row, unread.
   - Clicking it opens that order on `/orders`, with Approve decline and Reject decline under the reason.
7. Turn off the network on the manager's computer for about 30 seconds. Meanwhile, request a decline on another Waiting or Scheduled order from the mobile app. Turn the network back on. Expected: within a few seconds of reconnecting, without a manual reload, the badge counts the new notification.
8. Create a work order with two technicians, starting now. On the mobile app, both technicians accept and press Start. Expected:
   - When technician 1 presses Finish, no new notification reaches the manager's bell within 10 seconds.
   - When technician 2 presses Finish and records a signature, exactly one "Work order completed" row appears without a reload. It has a clipboard-with-check icon and the body `WO-000xx · <job title> · <day> <month>, <time>`.
   - The other active managers of the company get the same notification.
   - Clicking the row opens that order on `/orders`, shown as Completed.
9. Within an hour, on the same order, the technician replaces the signature from the mobile app. Expected: no new notification.
10. As the manager, open another started order whose start time has passed. In the details panel, use Finish work for every technician who has not finished, and enter the no-signature reason when the dialog asks for it. Expected: the order becomes Completed, and no "Work order completed" notification arrives.
11. Sign in as the manager with no notifications. Expected: no badge. The bell shows "No notifications yet.", with no "Mark all as read".
12. As a manager with unread notifications, turn off the network and click "Mark all as read". Expected: a short red line, "Check the connection and try again.", appears, and the rows return to unread. Turn the network back on.
13. Once a manager has 10 or more unread notifications, for example after repeating step 6, check the bell. Expected: the badge reads "9+", and the list scrolls inside the panel while its header stays in place.
