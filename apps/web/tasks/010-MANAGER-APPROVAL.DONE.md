# 010 — Manager Decline Request Approval

| | |
| --- | --- |
| **Status** | TODO |
| **Date** | 2026-12-12 |
| **App** | Web (manager) + database |
| **Requirements** | MGR-10, AC-5, PRD 6.3 (L134–136), PRD 9 (L243) |
| **Prototype** | None. The layout follows `docs/design.md`. |

## 1. Goal

Let the manager approve or reject a technician's decline request, so that an order never stays stuck in `Waiting`.

Today a technician can send a decline request with a reason (TEC-3, `request_decline` exists), but the order details panel only shows the reason. The panel has no buttons, there is no server action, and the database function `decide_decline_request` does not exist.

What the spec requires:
- **PRD L135–136, AC-5:** Approve removes that technician and the others stay. With nobody left, the order returns to `New`. Reject makes the technician Accepted, and they must carry out the service.
- **PRD L243:** the technician who asked is notified.
- **`docs/db.md` L1517:** `decide_decline_request(p_request_id uuid, p_approve boolean) returns void`.
  - Allowed only while the request is `pending`.
  - Approval deletes the technician's `order_technicians` row; rejection sets `accepted`.
  - Afterwards it refreshes the status and sends `decline_approved` or `decline_rejected`.

No new table, enum or RLS policy is needed. `order_decline_requests`, `decline_status` and `notification_type` (with `decline_approved` and `decline_rejected`) already exist. Only new functions are added.

## 2. Conflicts with the current docs

- `docs/db.md` L1517 gives no notification wording for `decline_approved` and `decline_rejected`. A-82 below sets it.
- `docs/api/openapi.yaml` L58 lists `decide_decline_request` as "Planned, not built yet", and there is no path for it.
- `cancel_work_order` leaves pending decline requests open, so a cancelled order can still show a reason. This task leaves that as it is (see section 7).

## 3. Confirmed decisions (add to PRD section 13 as A-81 and A-82)

| ID | Topic | Decision |
| --- | --- | --- |
| A-81 | Deciding a decline request | In the order details panel, under the technician's decline reason, the manager sees Approve decline and Reject decline. Each opens a confirmation that states the result: the technician is removed (and the order returns to `New` if nobody is left), or the technician stays as Accepted. The buttons appear only while the order is `Waiting` or `Scheduled` (MGR-10, AC-5). |
| A-82 | Decline decision notification | The technician gets "Decline request approved" or "Decline request rejected". The body uses the same format as other order notifications: `WO-00042 · <job title> · 14 Dec, 09:00`. |

## 4. Implementation

### Step 1: Documentation

- Add A-81 and A-82 to `docs/PRD.md` section 13.
- `docs/db.md` L1517: add the notification titles and the error codes (`not_authorized`, `invalid_input`, `order_not_found`, `invalid_order_state`).
- `docs/api/openapi.yaml`:
  - Remove `decide_decline_request` from "Planned, not built yet" (L58).
  - Add `POST /rest/v1/rpc/decide_decline_request`, modelled on `request_decline` (L1141–1170). It uses `operationId: decideDeclineRequest`, takes a body with `p_request_id` (uuid) and `p_approve` (boolean), and returns 204, 400 RuleError or 401.

### Step 2: Migration `supabase/migrations/<timestamp>_manager_decline_decisions.sql`

Follow `private.cancel_work_order` (`20261111191107_manager_work_orders.sql:340-467`) and the steps in `docs/db.md` 8.1.

`private.decide_decline_request(p_request_id uuid, p_approve boolean) returns void`, `security definer`, `set search_path = ''`:

1. **Identity.** Take it from `private.managed_company_id()` and `auth.uid()`. If either is null, raise `not_authorized`. If a parameter is null, raise `invalid_input`.
2. **Find the request.** Read its `work_order_id`, filtered by `company_id`. If there is none, raise `order_not_found`.
3. **Lock.** Lock the order first (`select * ... for update` with the company check). Then lock the request and the technician's `order_technicians` row (`for update`). This is the same lock order the other order functions use.
4. **Check.** Raise `invalid_order_state` if any of these hold:
   - the request is not `pending`;
   - the order is not `waiting` or `scheduled` (the same rule as A-6 in `request_decline`);
   - the technician's row is missing, or its confirmation is not `decline_requested`.

   This also covers two managers deciding at the same moment.
5. **Close the request.** Set `status` to `approved` or `rejected`, `decided_by = v_actor` and `decided_at = now()`. The check constraint requires all three together.
6. **Apply the decision.**
   - **Approve:** `delete from public.order_technicians` for that technician. The history stays in `order_decline_requests`.
   - **Reject:** set `confirmation = 'accepted'` and `confirmed_at = coalesce(confirmed_at, now())`.
7. **Refresh the status.** `perform private.refresh_order_status(order_id)`. It produces `new`, `scheduled` or `waiting` without extra code.
8. **Notify.** `perform private.notify(array[technician_id], order_id, 'decline_approved' | 'decline_rejected', <title from A-82>, private.order_notification_body(order_code, job_title, scheduled_start))`.

Grants follow `cancel_work_order`:
- **Private function:** `revoke all ... from public`, then `grant execute ... to authenticated`.
- **Public wrapper:** a one-line `security invoker` function, with `revoke ... from public, anon, service_role` and then `grant execute ... to authenticated`.

**Applying it.** Use `mcp__supabase__apply_migration`. The VS Code panel declines migrations that contain `delete from` together with `revoke`. If that happens, do not fall back to `execute_sql`. Instead:
1. Ask the user to apply the file from a Claude Code CLI session.
2. Check it with `list_migrations`.
3. Rename the file to the recorded version.
4. Compare `md5(prosrc)` with the function bodies in the file.

Then run `mcp__supabase__generate_typescript_types` and write the result to `apps/web/src/lib/database.types.ts` and `apps/mobile/src/lib/database.types.ts`.

### Step 3: Data loading

In [order-details.ts](apps/web/src/app/(manager)/orders/order-details.ts):
- Select `id, technician_id, reason` from `order_decline_requests`, instead of only `technician_id, reason`.
- In `OrderTechnicianDetail`, replace `declineReason: string | null` with `declineRequest: { id: string; reason: string } | null`. Its only reader is `order-details.tsx`.

### Step 4: Permission rule

In [orders.ts](apps/web/src/lib/orders.ts), add `canDecideDecline: status === "waiting" || status === "scheduled"` to `orderPermissions`. This mirrors the database rule.

`orders.test.ts` L46–47 compares the whole object with `toEqual`, so add the new field to those expectations. No new tests are needed.

### Step 5: Server action

In [actions.ts](apps/web/src/app/(manager)/orders/actions.ts), add `decideDeclineRequest(requestId: string, approve: boolean): Promise<ActionResult<null>>`. Copy `cancelWorkOrder` (L149–162) and follow the Tech.md order:
1. `requireRole("manager")`
2. Validate with Zod: `z.object({ requestId: z.uuid(), approve: z.boolean() })`
3. Call `supabase.rpc("decide_decline_request", { p_request_id, p_approve })`
4. Map errors with `errorMessage(rpcErrorCode(error))`
5. Call `revalidateOrders()`

`lib/errors.ts` needs no change, because every code the function raises already has a message.

### Step 6: Decision buttons

Create a new client component, `apps/web/src/components/manager/decline-request-actions.tsx`.

- **Props:** `requestId`, `technicianName`, `orderCode`, `isLastTechnician`.
- **Controls:** two `ConfirmAction` components (`components/admin/confirm-action.tsx`). Each uses `triggerVariant="outline"` with a small trigger, `confirmClassName={PRIMARY_ACTION}` (`components/admin/styles.ts`) and `cancelLabel="Go back"`.
  - An approval can be undone by assigning the technician again, so it is not destructive under Design.md.
  - Errors appear inside the dialog, which `ConfirmAction` already does.

| | Approve decline (icon `Check`) | Reject decline (icon `X`) |
| --- | --- | --- |
| Title | "Approve the decline of {name}?" | "Reject the decline of {name}?" |
| Description | "{name} is removed from {code} and notified." followed by "Nobody is left on the order, so it returns to New." or "The other technicians stay." | "{name} stays on {code} as Accepted and must carry out the service. They are notified." |

In [order-details.tsx](apps/web/src/components/manager/order-details.tsx) L113–118:
- The existing reason box reads `technician.declineRequest.reason`.
- Under the reason, render `<DeclineRequestActions>` only when `permissions.canDecideDecline` is true.
- Pass `isLastTechnician = details.technicians.length === 1`.

The panel is shared, so the buttons work on both `/orders` and `/calendar`.

Pages refresh with no extra code:
- `revalidateOrders()` refreshes `/orders`, `/calendar` and the dashboard.
- Deleting or updating the `order_technicians` row fires the existing `order_changed` broadcast. Other managers then get `router.refresh()`, and the red border on the calendar block disappears.

The mobile app does not change. The technician is notified through the existing `notification_created` realtime and push trigger, and the icons for `decline_approved` and `decline_rejected` already exist.

## 5. Verification

**Prerequisite (user).** Add `VERIFY_TECHNICIAN_EMAIL` and `VERIFY_TECHNICIAN_PASSWORD` to the root `.env.local`. The technician must belong to the same company as `VERIFY_MANAGER_*`, which already exists there, and must have changed their temporary password.

1. **Static checks.** Run `pnpm typecheck`, `pnpm lint` and `pnpm vitest run apps/web/src/lib/orders.test.ts`, and paste the real output.
2. **Database metadata, through the Supabase MCP.**
   - `list_migrations`
   - Query `pg_proc` and the routine privileges: the function is security definer with `search_path=''`, and only `authenticated` can execute it.
   - `get_advisors` (security)
3. **`scripts/verify.ts`.** Run it with `pnpm tsx --env-file=.env.local --env-file=apps/web/.env.local scripts/verify.ts`. It signs both accounts in with the publishable key and a password, then:
   1. **Set up.** The manager calls `create_work_order` with the test technician assigned. The order is `waiting`.
   2. **Reject path.** The technician calls `request_decline`, and the manager calls `decide_decline_request(id, false)`. Expect:
      - the technician's row is `accepted`;
      - the order is `scheduled`;
      - the request is `rejected`, with `decided_by` set;
      - the technician can read a `decline_rejected` notification.
   3. **Approve path.** The technician calls `request_decline` again, and the manager calls `decide_decline_request(id, true)`. Expect:
      - the technician's row is gone;
      - the order is `new` (AC-5);
      - the request is `approved`;
      - a `decline_approved` notification exists.
   4. **Negative cases.**
      - Deciding the same request again raises `invalid_order_state`.
      - The technician calling `decide_decline_request` raises `not_authorized`.
   5. **Clean-up.** The manager calls `cancel_work_order`, which leaves one cancelled test order in the test company.

   Paste the script's output, then delete the file.
4. **Live rows.** After the script, use `execute_sql` to select the rows from `order_decline_requests`, `order_technicians`, `work_orders` and `notifications` for the test order, and paste them.
5. **Manual QA.**
   - Approve on an order with one technician: the order goes to `New`, and the red border on `/calendar` disappears.
   - Approve on an order with two technicians: one technician stays.
   - Reject: the badge shows Accepted, and the order is `Scheduled`.
   - The notification arrives on the technician's phone.
   - A cancelled order with an open request shows the reason with no buttons.

## 6. Files

- `supabase/migrations/<timestamp>_manager_decline_decisions.sql` (new)
- `apps/web/src/components/manager/decline-request-actions.tsx` (new)
- `apps/web/src/app/(manager)/orders/order-details.ts`
- `apps/web/src/app/(manager)/orders/actions.ts`
- `apps/web/src/components/manager/order-details.tsx`
- `apps/web/src/lib/orders.ts`, `apps/web/src/lib/orders.test.ts`
- `apps/web/src/lib/database.types.ts`, `apps/mobile/src/lib/database.types.ts` (regenerated)
- `docs/PRD.md`, `docs/db.md`, `docs/api/openapi.yaml`

## 7. Known limitations

- `cancel_work_order` does not close pending requests. A cancelled order still shows the reason, without buttons. This behaviour already exists and is outside MGR-10.
- After an approval, if the technician opens the notification on mobile, they see "This work order isn't available." because they are no longer on the order.
- The decision is not written to the activity log. Under A-28 the log covers only company and account events.

## Manual QA

**Setup.** Sign in on the web as the manager. On a phone, sign in to the mobile app as a technician of the same company who has already changed their temporary password, and allow notifications. Below, that technician is "T1".

1. **Reject: buttons appear.** On `/orders`, create an order for tomorrow with only T1 assigned. On the phone, open the order, tap Decline, enter the reason "QA reject" and send it. On the web, open the order.
   **Expected:** the status is Waiting. Under T1 there is a grey box "Decline request: QA reject", and under it two outline buttons: "Approve decline" (check icon) and "Reject decline" (X icon).
2. **Reject: dialog, Go back, confirm.** Click Reject decline.
   **Expected:** the dialog title is "Reject the decline of {T1's name}?" and the text is "{T1's name} stays on WO-xxxxx as Accepted and must carry out the service. They are notified." The buttons are "Go back" and a blue "Reject decline".
   Click Go back. **Expected:** the dialog closes and nothing changes.
   Open it again and click Reject decline. **Expected:** the dialog closes. T1's badge shows Accepted, the reason box and both buttons are gone, and the status badge shows Scheduled.
3. **Reject: technician notified.** Look at the phone.
   **Expected:** within a few seconds, "Decline request rejected" appears in the app's notifications, with the body `WO-xxxxx · <job title> · <day> <Mon>, <HH:MM>`. If the app is in the background, it arrives as a push notification.
4. **Approve, last technician: from the calendar.** On the phone, T1 declines the same order again with the reason "QA approve". On the web, open `/calendar` on that day.
   **Expected:** T1's block for the order has a red border and an alert icon.
   Open the order from the block and click Approve decline. **Expected:** the title is "Approve the decline of {T1's name}?" and the text is "{T1's name} is removed from WO-xxxxx and notified. Nobody is left on the order, so it returns to New."
   Click Approve decline. **Expected:** T1 disappears from the Technicians card, the status shows New, and the red-bordered block is gone from T1's row.
5. **Approve: technician notified.** Look at the phone.
   **Expected:** "Decline request approved" arrives, with the same body format as in step 3. Tapping it shows "This work order isn't available." (a known limitation).
6. **Approve, one of two technicians.** Create an order with T1 and a second technician, T2. T2 may still have a temporary password. On the phone, T1 declines with a reason. On the web, open the order and click Approve decline.
   **Expected:** the dialog text ends with "The other technicians stay."
   Confirm. **Expected:** only T2 remains, with the badge Pending, and the status stays Waiting.
7. **Other open tabs refresh.** Create an order with T1, and have T1 decline it. Open the order in two browser tabs. In tab A, click Reject decline and confirm.
   **Expected:** within a few seconds, without a reload, tab B shows T1 as Accepted with no reason box and no buttons.
8. **Stale decision shows an error in the dialog.** Repeat step 7 with a new decline, but open the Approve decline dialog in tab B first, then confirm a decision in tab A. If the dialog in tab B is still open, click its confirm button.
   **Expected:** no second decision is applied. Tab B either refreshes and loses the buttons, or shows "This work order can no longer be changed in its current status. Reload the page." inside the dialog.
9. **Cancelled order hides the buttons.** Create an order with T1, have T1 decline it, then cancel the order from the panel's actions menu.
   **Expected:** the status shows Cancelled. The "Decline request: …" reason is still visible, and there are no Approve decline or Reject decline buttons.

**Review notes**

- `pnpm typecheck` fails across the repo on `apps/mobile/app/_layout.tsx(11,8): error TS2882` (`../global.css`). This failure existed before this task: the file, `tsconfig.json` and `package.json` are unchanged. Mobile `tsc` exits 0 when only `--noUncheckedSideEffectImports` is turned off, and `apps/web` typecheck exits 0. It is outside this task.
- Two managers deciding at the same instant was not verified. Only a sequential second decision was tested, and it raised `invalid_order_state`.
- `VERIFY_TECHNICIAN_*` is not in `.env.local`. The database round trip therefore ran in the live database as the real manager and technician accounts, inside one transaction that was rolled back. No rows remain, and `next_order_number` is unchanged at 18.
