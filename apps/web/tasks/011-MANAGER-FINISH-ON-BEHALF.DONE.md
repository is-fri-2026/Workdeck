# 011 — Manager Finishes Work on a Technician's Behalf

| | |
| --- | --- |
| **Status** | TODO |
| **Date** | 2026-12-13 |
| **App** | Web (manager) |
| **Requirements** | MGR-11, AC-9, A-13, A-14 |
| **Prototype** | None. The layout follows `docs/design.md`. |

## 1. Goal

Let a manager finish work for an assigned technician who did not press Finish, for any reason. This is allowed once the appointment start has passed, on a `Waiting`, `Scheduled` or `In progress` order (AC-9, A-13).

- The manager enters the finish date and time. If the technician never pressed Start, the manager also enters the start date and time.
- Entered times count in statistics like measured times (PRD 8). The record shows that the manager entered them.
- The first entered work moves the order to `In progress`. When the manager closes the last open part and no signature exists, the manager enters the no-signature reason, and the order becomes `Completed`.

Already in place:

- `order_technicians.started_by` and `finished_by` exist (core schema).
- The "Entered by manager" tag is shown in [order-details.tsx](apps/web/src/components/manager/order-details.tsx) (lines 100-105) and on the calendar (`get_calendar_entries.entered_by_manager`).
- The function contract is in `docs/db.md` section 8.2 (lines 1518-1527).

Not built yet: the database function, the server action and the UI.

## 2. Conflicts with the current docs

- `docs/api/openapi.yaml` line 58 lists `finish_work_on_behalf` as "Planned, not built yet". Step 1 moves it to a real path.
- The web `lib/errors.ts` has no messages for `appointment_not_started`, `invalid_time` and `no_signature_reason_required`, although `docs/db.md` line 1501 lists all three.
- Otherwise none. The function follows the contract in `docs/db.md` 8.2 as written.

## 3. Confirmed decisions (add to PRD section 13 as A-83)

| ID | Topic | Decision |
| --- | --- | --- |
| A-83 | Finishing on a technician's behalf | In the order details panel, each assigned technician who has not finished has a Finish work button.<br>The button shows on `Waiting`, `Scheduled` and `In progress` orders once the appointment start has passed. The button is not on the calendar blocks. It shows in the order details panel, which a calendar block also opens (A-68).<br>The dialog asks for the finish date and time, plus the start date and time when the technician never pressed Start. The times default to the planned slot and are never later than now.<br>When the finish closes the last open part and no signature exists, the dialog also asks for the no-signature reason.<br>Nobody is notified, because PRD section 9 lists no such event. |

## 4. Implementation

### Step 1: Documentation

- Add A-83 to `docs/PRD.md` section 13.
- In `docs/db.md` line 1518, add "Implemented in the `manager_finish_on_behalf` migration (task 011)" to the row.
- `docs/api/openapi.yaml`:
  - remove `finish_work_on_behalf` from the "Planned" list (line 58);
  - add `/rest/v1/rpc/finish_work_on_behalf` with the tag `[Manager]`, modelled on `decide_decline_request` (lines 659-690). It returns `OrderStatus`, plus 400 `RuleError` and 401.

### Step 2: Database (one migration, `<ts>_manager_finish_on_behalf.sql`)

Template: `supabase/migrations/20261212221222_manager_decline_decisions.sql`. It has a `private.` function with `security definer`, a thin `public.` wrapper with `security invoker`, and the same revoke and grant block.

`private.finish_work_on_behalf(p_order_id uuid, p_technician_id uuid, p_finished_at timestamptz, p_started_at timestamptz default null, p_no_signature_reason text default null) returns order_status`, in this order:

1. **Identity.** Set `v_company_id := private.managed_company_id()` and `v_actor := auth.uid()`. Either one null raises `not_authorized`. A null `p_order_id`, `p_technician_id` or `p_finished_at` raises `invalid_input`.
2. **Locks.** Lock the order `for update` with `company_id = v_company_id`. If it is missing, raise `order_not_found`. Then lock the `order_technicians` row. If it is missing, raise `invalid_technician`.
3. **State checks, read after the locks.**
   - The order is not `waiting`, `scheduled` or `in_progress`, or the technician is already `finished`: `invalid_order_state`.
   - `now() < scheduled_start`: `appointment_not_started`.
4. **Start time.**
   - Technician is `not_started`: `p_started_at` is required (`invalid_input` otherwise), and `started_by` becomes the manager.
   - Technician has started: `p_started_at` must be null, otherwise `invalid_order_state`, because the technician started in the meantime. The start is the existing `started_at`.
5. **Finish time.** `p_finished_at > now()` or `p_finished_at < start` raises `invalid_time`.
6. **Last part check, before any write.** The finish closes the last open part when no other technician on the order is unfinished and no `order_signatures` row exists. In that case `btrim(p_no_signature_reason)` is required, otherwise raise `no_signature_reason_required`.
7. **Break.** End the open break linked to this order (`technician_breaks.work_order_id = p_order_id`) at `greatest(p_finished_at, started_at)`.
8. **Decline request.** Close a pending decline request as `rejected`, with `decided_by` and `decided_at`.
9. **Technician row.** Update it with:
   - `confirmation = 'accepted'` and `confirmed_at = coalesce(confirmed_at, now())`;
   - `work_state = 'finished'`;
   - `started_at`, and `started_by = coalesce(started_by, v_actor)`;
   - `finished_at = p_finished_at` and `finished_by = v_actor`;
   - `work_seconds = private.personal_work_seconds(technician, start, p_finished_at)`.
10. **Signature.** If this is the last part and there is no signature, insert into `order_signatures` the `no_signature_reason` and `recorded_by = v_actor`.
11. **Status.** Return `private.refresh_order_status(p_order_id)`. It already derives `in_progress` or `completed`, and it recomputes the order's `started_at` as the minimum, so an entered start that is earlier than the first start is handled.

The function sends no `notify` (PRD 9). The existing realtime trigger on `order_technicians` refreshes the manager pages.

How to apply it (Tech.md):

1. Use the Supabase MCP `apply_migration`.
   - If the VS Code panel declines it, try once more, then apply it from a Claude Code CLI session.
   - Never fall back to `execute_sql`.
2. Rename the file if `list_migrations` records a different version.
3. Run `get_advisors`.
4. Run `generate_typescript_types` and write the output to both `apps/web/src/lib/database.types.ts` and `apps/mobile/src/lib/database.types.ts`.

### Step 3: Pure logic in `apps/web/src/lib/orders.ts`

- `canFinishOnBehalf({ status, scheduledStart, workState }, now): boolean`. True when:
  - the status is `waiting`, `scheduled` or `in_progress`;
  - `now >= scheduledStart`;
  - `workState !== "finished"`.
- `finishTimeDefaults({ scheduledStart, scheduledEnd, startedAt }, now)` returns `{ start: { date, time } | null, finish: { date, time } }`.
  - `start` is `null` when the technician has started. Otherwise it is the planned start.
  - `finish = min(now, max(ceilToMinute(startedAt ?? scheduledStart), floorToMinute(min(now, scheduledEnd))))`. A measured start has seconds, so the finish is never before it (F-1).
  - Convert the values with `todayString()` and `formatTime()` from `lib/time.ts`, as `orderToForm` does.

### Step 4: Schema and server action

- `apps/web/src/lib/schemas/finish-on-behalf.ts`: a Zod form schema.
  - Fields: `startDate` and `startTime` (optional), `finishDate`, `finishTime`, and `noSignatureReason` (optional, trimmed, at most 500 characters).
  - Refinements: the finish is not in the future and not before the start. Compare instants built with `zonedDateTimeToIso` (`lib/time.ts:174`).
  - When the technician has started, the dialog passes the measured start. A finish before its next whole minute shows "The finish can't be before the start. Enter {date, time} or later." on the Finish time field (F-1).
- `apps/web/src/app/(manager)/orders/actions.ts`: add `finishWorkOnBehalf(input)`, modelled on `decideDeclineRequest`:
  1. `requireRole("manager")`.
  2. Zod `safeParse`, with `orderId` and `technicianId` as UUIDs.
  3. Build the ISO times with `zonedDateTimeToIso`.
  4. Call `supabase.rpc("finish_work_on_behalf", …)`.
  5. Map an error with `errorMessage(rpcErrorCode(error))`.
  6. Call `revalidateOrders()` and return `ActionResult<OrderStatus>`.

### Step 5: Components

**New file:** `apps/web/src/components/manager/finish-on-behalf-dialog.tsx` (client component).

- **Pattern:** `add-technician-dialog.tsx`. It uses `Dialog`, React Hook Form with `zodResolver`, a form-level `Alert` for the server error, and a `Spinner` on the submit button.
- **Trigger:** an outline button with the classes `h-8 bg-card px-2.5`, the icon `TimerOff` and the label "Finish work", styled like `decline-request-actions.tsx`.
- **Title:** "Finish work for {name}".
- **Description:** "Enter the times {name} worked on {WO-…}. They count in statistics and show as entered by manager."
- **Fields:**
  - Start date and time, only when the technician is `not_started`. Otherwise show a read-only line "Started {date, time}".
  - Finish date and time. The inputs follow `order-form-fields.tsx:128-144`.
- **Notes shown by state:**
  - `on_break`: "The open break ends at the finish time."
  - `pending`: "{name} has not accepted yet. Finishing marks them as accepted."
  - An open decline request: "Their decline request will be rejected."
- **Reason field:** a `Textarea` labelled "Reason for no signature", shown only when `needsReason` is true. Helper text: "Nobody has recorded the client's signature. The order is completed with this reason."
- **Buttons:**
  - "Go back".
  - "Finish work", using `PRIMARY_ACTION`. It does not use the destructive styling, because finishing is not a destructive action (Design.md 5.1).
- **On success:** close the dialog.

**Change:** [order-details.tsx](apps/web/src/components/manager/order-details.tsx), in each technician `<li>` (lines 90-130).

- Compute `const now = new Date()` once.
- Render the dialog for each technician where `canFinishOnBehalf(...)` is true. Pass `orderId`, `orderCode`, the technician, `scheduledStart`, `scheduledEnd`, `defaults` from `finishTimeDefaults`, and `needsReason`.
- `needsReason = !details.signature && details.technicians.every((t) => t.id === technician.id || t.workState === "finished")`.
- The loader `order-details.ts` already returns everything needed and does not change.

### Step 6: Error messages

In `apps/web/src/lib/errors.ts`, add these codes and messages:

| Code | Message |
| --- | --- |
| `appointment_not_started` | "The appointment has not started yet. Reload the page." |
| `invalid_time` | "Check the times. The finish can't be in the future or before the start." |
| `no_signature_reason_required` | "Enter a reason for no signature." |

Mirror any missing ones in `apps/mobile/src/lib/errors.ts` (Tech.md 5.3).

## 5. Verification (per CLAUDE.md)

1. Run `pnpm typecheck` and `pnpm lint`, and paste the real output.
2. Unit tests with `pnpm vitest run apps/web/src/lib/orders.test.ts`, two tests at most:
   - `canFinishOnBehalf`: before the start, a `completed` order, a `finished` technician, and the allowed case;
   - `finishTimeDefaults`: now before and after the planned end, and a technician who started or did not.
3. Database through the Supabase MCP:
   - `list_migrations` and `get_advisors`;
   - compare `md5(prosrc)` of the function with the file;
   - after the script, the real rows from `order_technicians` (`started_by`, `finished_by`, `work_seconds`), `order_signatures` and `order_decline_requests`.
4. One throwaway `scripts/verify.ts`, run with `pnpm tsx scripts/verify.ts`, then deleted.
   - It signs in as a demo manager. The email and password come from env variables that the user provides.
   - It creates two orders titled "Verify MGR-11" with one demo technician each: one with a past start and one with a future start.
   - Orders cannot be deleted (PRD), so both stay in the demo database.

   | Call | Expected result |
   | --- | --- |
   | Order with a future start | `appointment_not_started` |
   | Finish in the future | `invalid_time` |
   | No start for a `not_started` technician | `invalid_input` |
   | Last part, no reason | `no_signature_reason_required` |
   | Last part, with a reason | `completed` |

5. Manual QA:
   - An order before its start shows no Finish work.
   - After the start, a `not_started` technician: enter start and finish. The order becomes `In progress`, and the row shows "Entered by manager".
   - A `working` technician: only the finish is asked for.
   - A technician on break: the break ends at the finish time.
   - The last technician with no signature: the reason field appears, and the order becomes `Completed`.
   - The calendar shows the entered work time against the planned slot.
   - The technician's Android app shows the work as finished.

## 6. Known limitations

- Whether the button shows is decided when the panel renders. If the appointment starts while the page is open, the button appears after a reload or a realtime refresh.
- The technician gets no notification (PRD 9). Their app shows the change after a refetch.
- An entered start has no lower bound, such as a limit on how far back it can be. The contract in `docs/db.md` asks for none.

## Review findings

Reviewed 2026-12-13. One confirmed defect (F-1) and two open questions (U-1, U-2). Everything else that could be checked passed.

### Confirmed defect

**F-1. The default finish is rejected when the technician pressed Start after the planned end.** Severity: low, because the manager can recover by typing a later minute. The code follows the Step 3 formula exactly. The formula causes the defect.

- **Behavior:** `finishTimeDefaults` rounds the finish down to the minute. When the measured start wins the `max(...)`, the default finish is up to 59 s before `started_at`, so the database raises `invalid_time`. The client schema cannot catch this, because it never knows the measured start. The dialog shows "Started …, 10:20" next to a finish of 10:20, then says "The finish can't be … before the start." The same happens for any finish typed in the start's minute.
- **Evidence** (`scripts/verify.ts`, since deleted):
  - Start `2026-11-12T09:20:37.512Z`, planned slot 09:00–10:00 Ljubljana: the default finish is `10:20`, which is `09:20:00Z`. "default finish < started_at: true", and the client schema accepts it.
  - The RPC with start `+20 min 37 s` and finish `+20 min` returned `invalid_time`.
- **Reproduce:**
  1. Plan an order 09:00–10:00.
  2. The technician presses Start at 10:20:37 and never presses Finish.
  3. As the manager, open the order and click Finish work, then submit the prefilled values.
  4. Expected: the work is finished. Actual: "Check the times. The finish can't be in the future or before the start."
- **Fix needs your decision:** Step 3 prescribes rounding down. One option is to round up to the next minute when the start wins, capped at now.

### Open questions (not defects)

- **U-1. Is Finish work allowed in the details panel on the calendar page?** A-83 says "Finish work is not offered on the calendar." A-68 says a calendar block opens "the existing order details panel". `calendar/page.tsx:196` renders the same `OrderDetailsContent`, so the button shows there. That is correct if "on the calendar" means the timeline blocks, and wrong if it means the whole calendar page.
- **U-2. `pnpm typecheck` does not pass clean, but not because of this task.**
  - `apps/web` passes.
  - `apps/mobile` fails with one error: `app/_layout.tsx(11,8): error TS2882: Cannot find module or type declarations for side-effect import of '../global.css'`.
  - That file is unchanged since HEAD. Under TypeScript 6.0.3, `nativewind/types` declares no `*.css` module.
  - The task's mobile files (`errors.ts`, `database.types.ts`) produce no errors.

### Verdicts by criterion

| Criterion | Verdict | Evidence |
| --- | --- | --- |
| A-83 in PRD 13, db.md row note, openapi path and "Planned" list | PASS | grep `docs/PRD.md:463`, `docs/db.md:1518`; `git diff docs/api/openapi.yaml` |
| Migration applied under the file's version | PASS | `list_migrations`: `20261213144427 manager_finish_on_behalf` |
| Deployed function equals the file | PASS | `md5(prosrc)`: private `5659d199…`, public `19359c21…`, both equal to the file |
| `security definer` private, `security invoker` public, grants | PASS | `pg_proc`: `prosecdef` true/false, `search_path=""`, EXECUTE only `postgres` and `authenticated` |
| Advisors | PASS | No security or performance lint names the function |
| Types in both apps | PASS | Both files contain `finish_work_on_behalf`; `cmp`: identical |
| `appointment_not_started`, `invalid_time` (future, before start), `invalid_input` (no start), `order_not_found`, `invalid_technician`, `invalid_order_state` (finished technician, completed order), `no_signature_reason_required` (missing, blank) | PASS | verify.ts: all 12 calls as expected |
| First entered work: `in_progress`; last part with a reason: `completed` | PASS | verify.ts, and rows of WO-00020 |
| Technician row: `accepted`, `confirmed_at`, `finished`, `started_by`/`finished_by` = manager, `work_seconds` | PASS | WO-00020 rows: both technicians `started_by_manager`/`finished_by_manager` true, `work_seconds` 3000 |
| Order `started_at` = earliest entered start | PASS | WO-00020 `started_at` 16:16 UTC = the earlier start |
| Signature row with the trimmed reason, `recorded_by` = manager | PASS | `order_signatures`: "Client left before the end.", no storage path or signer |
| No notification | PASS | `notifications` for both orders: only `order_assigned` from creation |
| `not_authorized` for a non-manager | NOT VERIFIED | No technician or other-company session was used |
| Start sent for a technician who pressed Start: `invalid_order_state` | NOT VERIFIED | Needs a technician session |
| Open break ends at the finish | MANUAL | Needs a technician on break |
| Pending decline request closes as `rejected` | MANUAL | Needs a technician decline request |
| Concurrent finishes are serialized by the order lock | NOT VERIFIED | Needs two concurrent sessions |
| `canFinishOnBehalf` | PASS | `pnpm vitest run apps/web/src/lib/orders.test.ts`: 6 passed |
| `finishTimeDefaults` | FAIL | F-1. The unit test passes for the formula as written |
| Error messages (web), mirror (mobile) | PASS | `tsc` enforces `Record<ErrorCode, string>`; the texts match Step 6 |
| Finish work not offered on the calendar | NOT VERIFIED | U-1 |
| Dialog, notes, reason field, buttons, Entered by manager, calendar times, Android app | MANUAL | Section 5, item 5, after the rework |
| `pnpm lint` | PASS | `apps/mobile lint: Done`, `apps/web lint: Done` |
| `pnpm typecheck` | NOT VERIFIED | U-2 |

### Data left in the demo database

- **WO-00020** "Verify MGR-11": `completed`, both technicians finished by the manager, with a no-signature reason.
- **WO-00021** "Verify MGR-11": `waiting`, planned 15 Dec 2026 20:16 Ljubljana, one demo technician still `pending`. That technician received an `order_assigned` notification. Cancel it if it gets in the way.

### Rework (2026-12-13), decisions by the product owner

- **F-1:** The default finish is the first whole minute at or after the measured start, never later than now (Step 3). The dialog also checks a typed finish against the measured start and shows the error on the Finish time field (Step 4).
- **U-1:** The button stays in the order details panel, also when a calendar block opens it. A-83 now says the button is not on the calendar blocks (PRD section 13 and section 3 above).
- **U-2:** Left as is. The `apps/mobile` typecheck error predates this task and is out of scope.
- **Data:** The rework check left **WO-00022** "Verify MGR-11": `completed`, one demo technician finished by the manager, with the reason "Verify F-1 rework.".
