# Task 005: Manager work orders page (`/orders`)

## Context

`/orders` is still a placeholder (`apps/web/src/app/(manager)/orders/page.tsx` renders only a title). Managers can create orders only from a technician profile, and they cannot see all company orders, open an order, edit it, or cancel it. This task builds the company-wide order list from the approved prototype (adjusted to the PRD). It adds a details panel that slides in beside the list, editing through the existing order sheet, and cancelling. It covers MGR-5, MGR-6 (read only), MGR-8, MGR-9, and the overlap warning MGR-7 inside the edit form.

The database has the create and conflict functions but none of the edit functions. DB.md 8.2 defines `update_work_order`, `set_order_technicians`, `set_checklist_items` and `cancel_work_order`, but no migration has created them yet. So the work starts with a migration.

After approval, this plan is saved as `apps/web/tasks/005-MANAGER-WORK-ORDERS.TODO.md` (the project's task-spec convention) before any code is written.

## Scope

### Included

**List (`/orders`)**
- Page heading "Work orders", with a description.
- Status filters, built as links: All, New, Waiting, Scheduled, In progress, Completed, Cancelled. Each shows a count, and the counts follow the current search and date range. All is the sum of the others.
- A search field that reuses `ListFilters` (search only). It matches the order ID, job title, client name and client address, ignores case, and waits 300 ms after typing stops.
- A date filter: one button reading "Any date", "12 Nov 2026", or "12 – 15 Nov 2026". It opens a popover with From and To date fields and Clear. Both filter the appointment date as whole days in Ljubljana time.
- A **"New work order"** button that opens the existing `CreateOrderSheet` with no technician preselected. Its success screen adds **"View order"**, which closes the sheet and opens the new order in the panel.
- Table columns:
  - **Order:** code in bold with tabular numerals, job title below it.
  - **Priority:** badge.
  - **Client & address:** client name, and the address with a map-pin icon.
  - **Technician:** an initials avatar and the first technician's name, then "+N". The full list is in the accessible label. With nobody assigned it shows "Not assigned".
  - **Appointment:** the date, then "time · duration".
  - **Status:** badge.
  - A chevron.
- Fixed order: newest appointment first. 10 per page, with "Showing 1–10 of 42 orders" next to the existing pagination.
- Empty states for "no orders yet" (with New work order) and "no match" (with Clear filters).

**Details panel**
- Opened by clicking a row: the whole row is a link and sets `?order=<id>`. The selected row gets the brand-tint background and `aria-current`.
- At 1280 px and wider, the panel sits beside the list. The list column narrows, nothing overlaps, and the panel slides in over 200 ms (none with reduced motion). It is sticky and scrolls on its own.
- Below 1280 px, the same content opens as a right-side `Sheet` over the list.
- Header: the order code, a status badge, the job title, "Created 12 Nov 2026, 08:14", a **"…" menu** shown only when the order can be cancelled, and Close.
- One scrolling panel with no tabs. The cards are:
  1. **Order details:** client, address, contact number, description, category, priority, appointment, and planned duration. The contact number is plain text with no icon or link (Design.md 5.8).
  2. **Technicians:** for each one, an initials avatar, the name, confirmation and work-state badges, their own start, finish and work time, and an "Entered by manager" neutral tag when `started_by` or `finished_by` is not the technician. An open decline request also shows its reason as read-only text.
  3. **Checklist:** "3/5" with a progress bar in brand blue on neutral, and read-only ticks. Unticked items are never styled as warnings.
  4. **Work time:** the order clock, meaning first start, last finish, and order duration (PRD 8). It shows "Not started" or "Still running" when there is no finish.
  5. **Field records:**
     - Photos: thumbnails behind signed URLs, with the count "N of 3".
     - Each technician's comment.
     - The signature on a white surface with the signer's name, or the no-signature reason.
- An **"Edit order"** button pinned at the bottom. On `Completed` or `Cancelled` orders it is replaced by a read-only note.
- An unknown order, or one from another company, shows "This work order was not found." in the panel and leaves the list as it is.

**Edit (same sheet, prefilled)**
- The form is shared with Create, with the title "Edit work order" and the button "Save changes".
- It changes the details (`update_work_order`), the technicians (`set_order_technicians`) and the checklist (`set_checklist_items`).
- The technicians field is disabled on `In progress` orders, with the text "Technicians can't be changed once work has started." (A-7).
- Checklist items keep their IDs, so items that stay keep their ticks.
- The overlap warning leaves out the order being edited (`p_exclude_order_id`).
- On success, the sheet shows "WO-00042 updated" with Close, and the panel and list refresh.

**Cancel:** "Cancel order" in the "…" menu, only on `New`, `Waiting` and `Scheduled`. A destructive confirmation dialog names the order. Afterwards the order is `Cancelled`, stays in the list, and the technicians are notified.

### Excluded (deliberately)
- Equipment (the column, the search, and the panel field), parts and materials, and the "Parts & time" and "History" tabs, all out of scope under PRD section 3.
- Row checkboxes and bulk actions, because no requirement exists.
- Approving or rejecting decline requests (MGR-10) and finishing on a technician's behalf (MGR-11). The panel only shows the state and the reason.
- Live updates through Realtime (Tech.md 7.4). The list refreshes after the manager's own actions only.
- Sortable columns and a per-page selector.
- Search by technician name.
- Manager edits to photos, comments or signatures.

## Decisions I made (not asked; correct me at approval)
1. **The selected order lives in the URL** (`order=<uuid>`), next to `q`, `status`, `from`, `to` and `page`. Reloading and Back keep the panel open, and the future calendar (MGR-16) can link to `/orders?order=<id>`. Changing filters or the page keeps the panel open.
2. **Saving an edit calls only the functions whose part changed**, in this order: details, then technicians, then checklist.
   - The server action re-reads the current order to decide what changed. It does not trust the client.
   - If a later step fails, the message says what was saved and what was not.
   - Changing details and the checklist in the same save sends technicians two "order edited" notifications.
3. **`update_work_order` writes nothing and sends no notification when no field changed.**
4. **Notification texts:**
   - Edit: title "Work order updated", body in the same format as create, `WO-00042 · <title> · 12 Nov, 09:00`.
   - Cancel: title "Work order cancelled", with the same body format.
5. **The status filters are links styled as tabs, not ARIA tabs,** because each one loads a new filtered list.

## Prerequisite work

1. **Migration** `supabase/migrations/<ts>_manager_work_orders.sql`, written through the Supabase MCP. Every write function is a definer in `private` with a one-line invoker wrapper in `public`, following the `create_work_order` pattern in `20261110200906_technician_profile.sql`. Each function revokes `EXECUTE` from `public`, `anon` and `service_role`, and grants it to `authenticated`.
   - `update_work_order(...)` per DB.md 8.2. Raises `invalid_order_state` on `completed` or `cancelled`. Uses the same 15–480 minute and constraint checks as create, raising `invalid_input`. Sends `order_edited` to the assigned technicians.
   - `set_order_technicians(p_order_id, p_technician_ids)` per 8.2:
     - Allowed only on `new`, `waiting` and `scheduled`.
     - Adds new technicians as `pending` and removes the others.
     - Closes a removed technician's pending decline as `approved`, with `decided_by` and `decided_at` set.
     - Refreshes the status and sends `order_assigned` to the new technicians.
     - Raises `invalid_technician` for an inactive user, a non-technician, or another company.
   - `set_checklist_items(p_order_id, p_items jsonb)` per 8.2:
     - Blank labels are dropped.
     - An ID that does not belong to the order raises `invalid_input`.
     - Array order sets `position`, and retained IDs keep `done_at` and `done_by`.
     - Sends `order_edited`.
   - `cancel_work_order(p_order_id)` per 8.2. Allowed only on `new`, `waiting` and `scheduled`. Sets `cancelled_at` and `cancelled_by`, and sends `order_cancelled`.
   - New read function `get_work_orders(p_search, p_status, p_from, p_to, p_limit default 10, p_offset default 0)`:
     - `security invoker`, with the company from `private.managed_company_id()`.
     - Returns `id, order_code, job_title, client_name, client_address, scheduled_start, scheduled_end, estimated_minutes, status, priority, category, technician_names text[], total_count`.
     - Search uses `strpos` over the lower-cased code, title, client and address, like `get_technician_orders`.
     - Sorted by `scheduled_start desc, id`, with the limit clamped to 1–50.
   - New read function `get_work_order_counts(p_search, p_from, p_to)` returns `(status, order_count)`.
   - Then: rename the file if `list_migrations` records a different version, run `get_advisors` for security and performance and fix what it reports, and run `generate_typescript_types` into `apps/web/src/lib/database.types.ts`. The mobile app has no `src` yet.
2. **Docs:**
   - DB.md 8.5: add the two read functions. DB.md 8.2: note the notification texts.
   - Tech.md 7.1: add a `/orders` route row and its URL parameters (`q`, `status`, `from`, `to`, `page`, `order`).
   - PRD section 13: add the decisions from this scoping as A-38 onward, "confirmed 2026-11-11", in the same style as A-33 to A-37.
3. **shadcn Popover:** `pnpm dlx shadcn@latest add popover`. It uses the base-nova style on `@base-ui/react`, so it adds no new dependency.

## Implementation steps

1. Save this spec as `apps/web/tasks/005-MANAGER-WORK-ORDERS.TODO.md`, then make the doc updates above.
2. Migration, advisors and types (prerequisite 1).
3. **Lib**
   - `lib/schemas/work-order.ts`:
     - The checklist becomes `{ id: uuid | null, label }[]` for both create and edit.
     - Add `editOrderSchema`.
     - Add `toUpdateOrderArgs`.
     - Update `emptyOrderForm(technicianId?)`, so no ID means no preselected technician.
   - New `lib/orders.ts` with two pure functions:
     - `orderPermissions(status)` returns `{ canEdit, canEditTechnicians, canCancel }`.
     - `orderEditPlan(current, next)` returns which parts changed.
   - `lib/orders.test.ts`, with at most 4 tests.
4. **Server actions** in `app/(manager)/orders/actions.ts`:
   - Add `updateWorkOrder(orderId, values)` and `cancelWorkOrder(orderId)`. Both follow Tech.md 7.3: `requireRole`, Zod, RPC, `errors.ts`, `revalidatePath("/orders")` plus the team routes.
   - `checkScheduleConflicts` takes an optional `excludeOrderId`.
5. **Shared form**
   - Extract the fields of `create-order-sheet.tsx` into `components/manager/order-form-fields.tsx`.
   - `CreateOrderSheet` gets:
     - an optional `technicianId`;
     - `triggerLabel`, defaulting to "Assign work order", so the profile does not change;
     - `showViewOrder`;
     - success text that does not mention "this profile" when no technician was preselected.
   - New `edit-order-sheet.tsx`.
   - `checklist-input.tsx` works on item objects.
   - `schedule-conflict-alert.tsx` takes `excludeOrderId`.
6. **List UI** in `app/(manager)/orders/page.tsx`:
   - Parses the parameters the same way as `team/[id]/orders/page.tsx` (`param`, `oneOf`, `dayParam`).
   - Runs `Promise.all` over the list, the counts, the active technicians for the picker, and the selected order's details.
   - New components:
     - `order-status-tabs.tsx` builds the links on the server and keeps `q`, `from`, `to` and `order`.
     - `order-date-filter.tsx` is a client component with the popover. It writes `from` and `to` and drops `page`.
     - `work-orders-table.tsx` makes each row a stretched link. It reuses `OrderStatusBadge`, `PriorityBadge` and `UserAvatar`, and the `formatDate`, `formatTime` and `formatDuration` helpers.
   - `TeamPagination` gets a `className` prop.
   - A page past the end redirects to the same parameters without `page`.
7. **Details UI**
   - New server-only `app/(manager)/orders/order-details.ts` loads, through RLS:
     - the `work_orders` row;
     - `order_technicians`, `order_checklist_items` (by `position`) and `order_photos` (by `slot`);
     - `order_signatures` and the pending `order_decline_requests`;
     - the names from `profiles`;
     - 10-minute signed URLs for the photos and the signature.
   - New components:
     - `order-details-pane.tsx` is a client component. Its media query chooses the inline `<aside>` or the `Sheet`, and Close removes `order`.
     - `order-details.tsx` holds the cards.
     - `order-actions-menu.tsx` holds the "…" menu with Cancel.
   - `confirm-action.tsx` gets optional controlled `open` and `onOpenChange`, so a menu item can open it.
8. Run the checks (Verification), then write the end-of-task report in the `Claude.md` format.

## Acceptance criteria

1. `/orders` lists only the manager's company orders, 10 per page, newest appointment first, with a "Showing X–Y of N orders" summary. Pagination keeps every other parameter.
2. The seven status filters show counts that match the list for the current search and date range. Choosing one resets to page 1.
3. Search finds an order by part of its code (`00042`), job title, client name or address, ignoring case, and keeps letters with diacritics (č, ć, š, ž, đ) as typed.
4. The date range includes both end days in Ljubljana time. The button label shows the range, and Clear removes it.
5. Clicking a row at 1280 px or wider opens the panel beside a narrowed list, with no overlap and the row highlighted. Reload keeps the panel open, and Close removes it. Below 1280 px, the panel opens over the list as a sheet.
6. The panel shows every card above with correct empty states. The contact number is plain text. The photo count reads "N of 3". The signature or its reason is shown.
7. Edit order is absent on `Completed` and `Cancelled` orders.
   - Editing details keeps the status and notifies the assigned technicians.
   - Replacing a technician moves the order to `Waiting`.
   - The technicians field is locked on `In progress`.
   - Checklist items that stay keep their ticks.
   - The overlap warning never lists the edited order itself.
8. Cancel order appears only on `New`, `Waiting` and `Scheduled`. It asks for confirmation, moves the order to `Cancelled`, keeps it in the list, and notifies the technicians. A direct RPC call on an `In progress` order returns `invalid_order_state` (AC-10).
9. New work order opens the shared sheet with no technician selected. "View order" opens the created order in the panel, and the list shows it.
10. An order ID from another company, or a random one, shows the not-found state. A direct RPC call against another company's order returns `not_authorized` or `order_not_found` (AC-1).
11. The interface is in English, uses only Design.md tokens, uses tabular numerals for IDs, dates and durations, and has visible keyboard focus. The technician profile's Assign work order still behaves as before.

## Verification

1. `pnpm typecheck` and `pnpm lint` pass clean, with the output pasted.
2. `pnpm vitest run src/lib/orders.test.ts`.
3. **Supabase MCP:**
   - `list_migrations` and `get_advisors`, with no new warnings.
   - `execute_sql` to show the new functions' grants.
   - After the verify script, `execute_sql` to read the real rows: the order status, `order_technicians`, the checklist `done_at` values kept, `cancelled_at` and `cancelled_by`, and the new `notifications` rows with their texts.
4. **`scripts/verify.ts`** signs in as a real manager, using credentials passed through environment variables at run time. It then calls:
   - `create_work_order`;
   - `get_work_orders` and `get_work_order_counts`;
   - `update_work_order`, `set_order_technicians` and `set_checklist_items`;
   - `cancel_work_order`, including the refused case on an `in_progress` order if one exists;
   - an RPC on another company's order ID, which must fail.

   Run it with `pnpm tsx scripts/verify.ts`, paste the output, and delete the file. Orders cannot be deleted (PRD 6.4), so the one test order, titled "Verify task 005", stays in the demo data as Cancelled.
5. Everything visual (layout, sliding, the narrow-screen sheet, the popover, the photos and signature) goes into the manual QA checklist in the report.

## Critical files

- **New:**
  - `supabase/migrations/<ts>_manager_work_orders.sql`
  - `apps/web/src/lib/orders.ts`, `lib/orders.test.ts`
  - `apps/web/src/app/(manager)/orders/order-details.ts`
  - `components/manager/{order-status-tabs, order-date-filter, work-orders-table, order-details-pane, order-details, order-actions-menu, edit-order-sheet, order-form-fields}.tsx`
  - `components/ui/popover.tsx` (CLI)
  - `apps/web/tasks/005-MANAGER-WORK-ORDERS.TODO.md`
- **Changed:**
  - `app/(manager)/orders/page.tsx`, `orders/actions.ts`
  - `components/manager/{create-order-sheet, checklist-input, schedule-conflict-alert, team-pagination}.tsx`
  - `components/admin/confirm-action.tsx`
  - `lib/schemas/work-order.ts`, `lib/database.types.ts`
  - `docs/PRD.md`, `docs/db.md`, `docs/Tech.md`
- **Reused as is:** `ListFilters`, `order-badges.tsx`, `UserAvatar`, `EmptyState`, `PageHeader`, `styles.ts` (`SURFACE`, `PRIMARY_ACTION`), `TechnicianPicker`, `lib/time.ts` (`dayStartIso`, `nextDayStartIso`, `formatDate`, `formatTime`, `formatDateTime`, `formatDuration`, `todayString`), and `labels.ts`.

## Review findings

Reviewed 2026-11-11. Implementation not edited, acceptance criteria unchanged.

### Confirmed defects (FAIL)

**F1. Migration not recorded in migration history (medium).**
- Behavior: the six new functions exist in the live database, but the migration was not applied through the migration system.
- Evidence: `list_migrations` ends at `20261110200906 technician_profile`. `select version, name from supabase_migrations.schema_migrations order by version desc` returns the same last row. There is no `manager_work_orders` entry. `pg_proc` shows `update_work_order`, `set_order_technicians`, `set_checklist_items`, `cancel_work_order`, `get_work_orders`, `get_work_order_counts` and `private.order_notification_body` already present, so they were created outside the history (for example with `execute_sql`). This breaks the rule "Schema changes ship as versioned migration files. No ad-hoc SQL", and the prerequisite step "rename the file if `list_migrations` records a different version".
- Repro: call `list_migrations` and compare it with `supabase/migrations/20261111120000_manager_work_orders.sql`. A fresh environment built from history has no order-editing functions. Re-applying the file as is fails, because it uses plain `create function`.
- Fix direction: reconcile the history (record the migration through the Supabase MCP with a name and version that match the file). Check that the file and the live definitions are identical.

**F2. Required live verification was not done and the throwaway script was left behind (low, process).**
- Evidence: `scripts/verify.ts` is still in the working tree (untracked). The spec says to run it, paste the output, and delete it. No order titled "Verify task 005" exists (`select count(*) ... = 0`), although the spec says one stays as Cancelled.
- Fix direction: run the check, paste the output into the report, and delete the script. The reviewer ran the equivalent checks in rolled-back transactions (below), which leave no rows, so they do not replace the implementer's run.

### Verdicts per acceptance criterion

Static: `pnpm typecheck` clean. `pnpm lint` clean (no output). `pnpm vitest run src/lib/orders.test.ts` 4 passed. `get_advisors` security: only the old `rls_auto_enable` and leaked-password warnings, nothing from this migration. Performance advisors were not run. Grants: all six public functions are `{postgres, authenticated}` only. Private definers: `authenticated` only.

Database evidence comes from a `DO` block, run as manager Erik Cojz via JWT claims and `set local role authenticated`, that ended in `raise exception` so everything rolled back (checked afterwards: 0 test rows).

| # | Verdict | Evidence / what remains |
|---|---|---|
| 1 | MANUAL (DB part PASS) | `get_work_orders` total = 10 = sum of `get_work_order_counts` in the company; another company's order is invisible (0 rows). UI summary text, 10 per page, newest first and parameter-keeping pagination need a click-through. |
| 2 | MANUAL (DB part PASS) | Sum of counts equals the list total. Tab counts and the reset to page 1 are UI. |
| 3 | MANUAL (DB part PASS) | `get_work_orders('ČERMELJ đuro')` returned 1 row; search by the code suffix returned 1 row. The 300 ms debounce and the diacritics typed in the field are UI. |
| 4 | MANUAL (DB part PASS) | The range 2027-03-01T23:00Z to 2027-03-02T23:00Z (2 Mar Ljubljana) returned the 2 Mar order. The unit test covers the Ljubljana day math. The button label and Clear are UI. |
| 5 | MANUAL | Layout, 200 ms slide, sticky panel, sheet below 1280 px, reload and Close. |
| 6 | MANUAL | All cards, empty states, plain-text contact number, "N of 3", signature or reason. |
| 7 | MANUAL (DB part PASS) | PASS in DB: details update sends exactly one `order_edited`, and an identical update sends none; replacing a technician moved the order to `waiting` and sent `order_assigned` to the new one; a checklist item with a kept ID stayed ticked (`ticked=t`), a new item was added, a blank one dropped, a foreign ID gave `invalid_input`; a 10-minute duration gave `invalid_input`; technicians on `in_progress` gave `invalid_order_state`; edit after cancel gave `invalid_order_state`. Not checked: that the overlap warning leaves out the edited order (`get_schedule_conflicts` with `p_exclude_order_id`), the disabled field and its text, and Edit being absent on Completed/Cancelled. |
| 8 | MANUAL (DB part PASS) | PASS in DB: cancel set `status=cancelled`, `cancelled_at` set, `cancelled_by` = the manager, and `order_cancelled` "Work order cancelled" / `WO-00010 · Verify task 005 (edited) · 2 Mar, 10:00` was sent to the technician; cancelling again and cancelling an `in_progress` order gave `invalid_order_state`. The menu shown only for the three statuses and the confirmation dialog are UI. |
| 9 | MANUAL | New work order with nobody preselected, then "View order" opening the panel and the list showing it. |
| 10 | MANUAL (DB part PASS) | PASS in DB: an order created in another company (rolled back) gave `order_not_found` for `cancel_work_order`, `update_work_order`, `set_order_technicians` and `set_checklist_items`, and 0 rows through RLS; a random ID gave `order_not_found`. The panel text "This work order was not found." is UI. |
| 11 | MANUAL | English text, tokens only, tabular numerals, keyboard focus, and that Assign work order on the technician profile still works. |

Result: FAIL on F1 (and F2). No FAIL on any acceptance criterion's behavior; criteria stay MANUAL until the UI is clicked through after the rework.

### Not verified
- Pending decline request closing as `approved` when its technician is removed (`set_order_technicians`): not exercised, because no order with a decline request exists.
- Realtime, push delivery and the web UI: need a browser and credentials the reviewer does not have.
