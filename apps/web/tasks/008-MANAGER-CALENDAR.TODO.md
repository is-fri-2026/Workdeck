# 008 — Manager Calendar

| | |
| --- | --- |
| **Status** | TODO |
| **Date** | 2026-11-27 |
| **App** | Web (manager) |
| **Requirements** | MGR-3, MGR-14, MGR-15, MGR-16 (amended), AC-13 (amended) |
| **Prototype** | Supplied by the team on 2026-11-27: horizontal technician timeline with an unassigned orders panel |

## 1. Goal

Give the manager one page that shows what every technician is doing at any moment, and lets the manager schedule work by dragging orders onto technicians.

- Technicians are rows, and time runs horizontally.
- Unassigned orders sit in a panel on the right and are dragged onto a technician's row.
- Each block's length follows the order's estimated duration.
- Once a technician starts and finishes, the block shows the time they actually worked.

The route `/calendar` and its nav item already exist. [calendar/page.tsx](apps/web/src/app/(manager)/calendar/page.tsx) is only a stub.

## 2. Conflicts with the current docs

The prototype contradicts three documents. The team confirmed on 2026-11-27 that the docs change (step 1):

- `docs/PRD.md` MGR-16: "The calendar has no dragging and no creation."
- `docs/Design.md:197`: "show no drag handles or resize affordances."
- `docs/Tech.md` 7.5 and T-5: `react-big-calendar`, which shows technicians as columns and cannot produce the prototype's row layout.

## 3. Confirmed decisions (add to PRD section 13 as A-57 to A-69)

| ID | Topic | Decision |
| --- | --- | --- |
| A-57 | Layout | The calendar is a resource timeline with technicians as rows and three views: Day, Week and Month. Navigation is Previous, Next and Today with a date label. View, date, filters and the open order live in the URL (`view`, `date`, `q`, `availability`, `specialization`, `order`). The calendar has a fixed height and scrolls inside itself on both axes, with a sticky hour header and a sticky technician column. The interface is in English (AC-19) and uses the `docs/Design.md` tokens, so breaks use the amber Break colors rather than the prototype's grey. |
| A-58 | Drag and drop scope | **Day:** a drop sets the technician and the start time, snapped to 15 minutes, and the duration comes from the order. **Week:** a drop on a day cell sets the technician and the date, and the order keeps its clock time in Ljubljana. **Month:** read only. Clicking a cell opens that day in Day view. |
| A-59 | Drop confirmation and several technicians | A drop opens a popover with:<br>- the order summary and the new slot;<br>- the dropped technician, already ticked;<br>- **Add technicians**, which lists the other technicians as free or busy for that slot, using the definition in A-49;<br>- the MGR-7 overlap warning;<br>- Cancel and Assign buttons.<br><br>An order with several technicians shows one block in each technician's row, and they all share one appointment. The order leaves the unassigned list once it has at least one technician. |
| A-60 | Changing existing blocks | Only `new`, `waiting` and `scheduled` blocks can be changed (A-7). The manager can:<br>- move a block in time;<br>- move it to another row, which replaces that technician, so the order returns to `waiting`;<br>- resize it by its right edge, 15 to 480 minutes in 15-minute steps;<br>- drag it back to the unassigned panel, which removes that technician, and the order returns to `new` when nobody is left.<br><br>Every change is confirmed in a small popover that names who will be notified. Moving the time of an order with several technicians moves all of its blocks. `in_progress`, `completed` and `cancelled` blocks cannot be dragged or resized. |
| A-61 | Past slots | Orders can be dropped or moved into a slot that has already started. |
| A-62 | Planned against actual | Once a technician starts, their block is filled from their own `started_at` to their `finished_at`. Until they finish, it runs to now and grows live. The planned slot stays behind it as a dashed outline. Breaks (MGR-15) appear as Break blocks at their actual times. |
| A-63 | Confirmation state on a block | Each state looks different, and a tooltip names it:<br>- **Pending:** faded, with a dashed border and a clock icon.<br>- **Accepted:** normal.<br>- **Decline requested:** red border and an alert icon. |
| A-64 | Unassigned panel | The panel lists every `new` order, whatever the visible range. It is sorted by priority, then by appointment. Each card shows:<br>- the category icon, job title, client and address, and duration;<br>- a priority badge;<br>- an Overdue tag when the appointment has passed;<br>- a drag handle.<br><br>Search filters on the client side. With no orders, the panel shows an empty state, and a dashed drop zone receives blocks dragged back. |
| A-65 | Technician column | Each row shows the initials avatar, name, specializations and availability (A-11). For the visible range it also shows scheduled hours and the order count, such as `5 h 30 min · 3 orders` (MGR-3, no percentage). The column has a search box, an availability filter and a specialization filter. |
| A-66 | Day hours | Day view opens on the company's working hours (`work_start` to `work_end`, or 08:00 to 16:00 when they are not set). The rest of the day, 00:00 to 24:00, is reachable by horizontal scrolling. On today, a red now line with a time badge appears, and the view opens with the now line at its left edge so the manager sees the hours ahead; earlier hours are reachable by scrolling back. |
| A-67 | Week and Month views | **Week:** technician rows by Monday-to-Sunday columns, with compact blocks (icon, title, time) inside each day cell. **Month:** technician rows by the days of the month. Each cell shows the order count and scheduled hours, shaded by load, and links to Day view. |
| A-68 | Opening an order | Clicking a block opens the existing order details panel on the calendar page (`?order=<id>`). The panel takes the place of the unassigned panel while it is open. Edit works as on `/orders`. |
| A-69 | Hidden orders | `cancelled` orders do not appear on the calendar. `completed` orders appear with their actual times. *(Assumption, confirm or correct.)* |

## 4. Implementation

### Step 1: Documentation

- **`docs/PRD.md`:**
  - Rewrite MGR-14 to MGR-16 and AC-13 for the timeline with drag and drop.
  - Add A-57 to A-69.
  - Note that MGR-3 is delivered by this task.
- **`docs/Design.md:197`:** cards in the unassigned list show a drag handle, and changeable blocks show a resize edge. Locked blocks show neither.
- **`docs/Tech.md`:**
  - Rewrite 7.5 for a custom timeline built from CSS grid, `date-fns` and `@date-fns/tz`, with `@dnd-kit/core`.
  - Replace the `react-big-calendar` library row with `@dnd-kit/core`, at the version checked at install.
  - Update T-5.
  - Remove the `react-big-calendar` risk row (Tech.md:543).
- **`docs/db.md`:**
  - Add the `schedule_work_order` contract to 8.2.
  - Add `get_calendar_entries` to 8.5.
  - Mark `get_technician_workload` as implemented.
  - Update AC-13 in section 11.

### Step 2: Database (one migration, `<ts>_manager_calendar.sql`)

The migration adds no tables, so it adds no new RLS policies. The functions follow DB.md 8.1: a definer function in `private`, a one-line invoker wrapper in `public`, and `EXECUTE` revoked from `public` and `anon` and granted to `authenticated` only.

1. **`schedule_work_order(p_order_id uuid, p_scheduled_start timestamptz, p_estimated_minutes integer, p_technician_ids uuid[]) returns void`** is one atomic write for drop, move, reassign, resize and unassign.
   - **Identity:** taken from `private.managed_company_id()`, and the function locks the order.
   - **Checks:**
     - Status must be `new`, `waiting` or `scheduled`, or it raises `invalid_order_state`.
     - Duration must be 15 to 480 minutes, or it raises `invalid_input`.
     - Technicians must be active and in the company, or it raises `invalid_technician`. Duplicates count once.
   - **Write:** updates `scheduled_start` and `scheduled_end` when they change. It then diffs the technicians the same way as `private.set_order_technicians` ([20261111191107_manager_work_orders.sql:133](supabase/migrations/20261111191107_manager_work_orders.sql#L133)): new technicians are added as `pending`, and a removed technician's pending decline closes as `approved`.
   - **Status:** calls `private.refresh_order_status`.
   - **Notifications:**
     - `order_edited` goes to the technicians who stay, only when the time changed.
     - `order_assigned` goes to the new technicians, with the new time.
     - Removed technicians get nothing (DB.md section 12).
     - Titles and bodies match the existing functions.
   - **No change:** with nothing changed, it writes and sends nothing.
2. **`get_calendar_entries(p_from timestamptz, p_to timestamptz)`** is `security invoker`. It returns one row for each order and technician pair, for company orders that are not `cancelled`. A row qualifies when the planned slot, or that technician's actual work, overlaps `[p_from, p_to)`.
   - Columns: `id`, `order_code`, `job_title`, `client_name`, `client_address`, `category`, `priority`, `status`, `scheduled_start`, `scheduled_end`, `estimated_minutes`, `technician_id`, `confirmation`, `work_state`, `started_at`, `finished_at` and `entered_by_manager`.
3. **`get_technician_workload(p_from, p_to)`** follows its existing contract in DB.md 8.5 exactly (MGR-3).

**Applying it:** use the Supabase MCP `apply_migration`. In the VS Code panel this call is declined, so the user applies the file from a Claude Code CLI session. Never fall back to `execute_sql`. Afterwards:

- run `list_migrations` and rename the file to the recorded version;
- compare `md5(prosrc)` with the function bodies in the file;
- run `generate_typescript_types` and `get_advisors`.

### Step 3: Server reads and actions

**`calendar/page.tsx`:**

- Calls `requireRole("manager")` and parses `view` and `date`.
- Computes the visible range with [lib/time.ts](apps/web/src/lib/time.ts) (`dayRange`, `weekRange`, `monthRange`).
- Loads the following in one `Promise.all`:
  - `get_calendar_entries`;
  - `technician_breaks` that overlap the range, as a direct select through RLS;
  - `work_orders` where `status = 'new'`, as a direct select;
  - `get_team_technicians` with limit 50 and the filters;
  - `get_technician_workload`;
  - `loadWorkHours` from [lib/ai/agent.ts](apps/web/src/lib/ai/agent.ts);
  - `loadOrderDetails` from [orders/order-details.ts](apps/web/src/app/(manager)/orders/order-details.ts), when `?order=` is set.

**`calendar/actions.ts`** (`"use server"`):

- `scheduleOrder(orderId, start, minutes, technicianIds): Promise<ActionResult<void>>` calls `schedule_work_order`. It validates input with Zod and maps errors through `errorMessage` and `rpcErrorCode` ([lib/errors.ts](apps/web/src/lib/errors.ts)).
- The MGR-7 warning in the popovers reuses `checkScheduleConflicts` from [orders/actions.ts](apps/web/src/app/(manager)/orders/actions.ts).

**`revalidateOrders()`** also revalidates `/calendar`.

### Step 4: Components (`apps/web/src/components/manager/calendar/`)

**Shell and navigation**

- **`calendar-toolbar.tsx`:** Previous and Next, the date label, the Day/Week/Month control and Today, built from links like `week-navigator.tsx`.
- **`calendar-shell.tsx`** (client): holds the `@dnd-kit/core` `DndContext` with the pointer and keyboard sensors. `onDragEnd` works out the intended change and opens the confirmation popover.

**Views**

- **`timeline-day.tsx`:** the hour header, and rows with lanes for overlapping blocks. It draws the now line, refreshed every 60 seconds, shades past time for display only, and auto-scrolls.
- **`timeline-week.tsx`:** each technician-and-day cell is a drop target.
- **`timeline-month.tsx`:** load-shaded cells that link to Day view.

**Blocks and rows**

- **`calendar-block.tsx`:**
  - category icon and the `--color-category-*` tokens;
  - the confirmation style (A-63);
  - the planned outline and the actual fill (A-62);
  - the resize handle, and a locked look when the block cannot be changed.
- **`break-block.tsx`:** a break, in the amber Break colors.
- **`technician-row-header.tsx`:** initials, name, specializations, the existing `AvailabilityBadge`, and the workload summary. The filters follow the pattern in `team-filters.tsx`.

**Panel and popovers**

- **`unassigned-panel.tsx`:** search, draggable cards, the empty state and the drop zone.
- **`assign-popover.tsx`:**
  - The technician list marks each one as free or busy, using the pure helpers `overlaps` and `conflictsAt` from [lib/ai/schedule.ts](apps/web/src/lib/ai/schedule.ts) on the entries already loaded.
  - The overlap warning uses `ScheduleConflictAlert`.
- **`move-confirm-popover.tsx`** and **`calendar-legend.tsx`.**

**Order details:** reuse `OrderDetailsPane`, `OrderDetailsContent` and `EditOrderSheet` as `/orders` does.

**Pure functions** in `apps/web/src/lib/calendar.ts`:

- `layoutLanes(entries)` arranges overlapping blocks into lanes.
- `pointerToSlot(px, scale, dayStart)` snaps to 15 minutes and handles daylight saving days.
- `weekDropStart(orderStart, targetDay)` keeps the Ljubljana clock time.
- `blockExtent(entry, now)` works out the planned and actual extents.

**Below 1280 px:** the right panel becomes a Sheet, as `OrderDetailsPane` does.

### Step 5: Realtime (the web app's first subscription, Tech.md 7.4)

- Add `lib/supabase/client.ts`, using `createBrowserClient`.
- Add a `manager-realtime.tsx` Client Component in [(manager)/layout.tsx](apps/web/src/app/(manager)/layout.tsx).
- It subscribes to the private channel `company:{id}:orders`, calling `setAuth()` before `subscribe` (Tech.md:540).
- On `order_changed`, and after a reconnect, it calls `router.refresh()`, debounced by about 1 second. This also updates the dashboard and `/orders` live.

### Step 6: Dependency

- `pnpm --filter web add @dnd-kit/core` is the only new dependency, and step 1 records it in Tech.md.

## 5. Verification (per CLAUDE.md)

1. **Static checks:** run `pnpm typecheck` and `pnpm lint` and paste the actual output.
2. **Database, through the MCP:**
   - Run `list_migrations` and `get_advisors` for security and performance.
   - Call `get_calendar_entries` and `get_technician_workload` for one day, and paste the real rows.
   - After `scheduleOrder`, paste the `work_orders` (status and slot), `order_technicians` and `notifications` rows.
3. **Server action:** write `scripts/verify.ts`, run it with `pnpm tsx scripts/verify.ts`, paste the output, then delete the file. It calls `schedule_work_order` for these cases:

   | Case | Expected result |
   | --- | --- |
   | Assign a `new` order | Technician added as `pending` |
   | Move the time | `order_edited` for the technicians who stay |
   | Replace a technician | Order becomes `waiting` |
   | Unassign the last technician | Order becomes `new` |
   | An `in_progress` order | Raises `invalid_order_state` |
   | 10 minutes | Raises `invalid_input` |
4. **Unit tests,** at most 4, run with `pnpm vitest run apps/web/src/lib/calendar.test.ts`:
   - `layoutLanes`;
   - `pointerToSlot`, including snapping and a daylight saving day;
   - `weekDropStart`, keeping the clock time across a daylight saving change;
   - `blockExtent`.
5. **Manual QA checklist** in the report, covering:
   - dragging from the list and adding more technicians;
   - moving, resizing and dragging back to the list;
   - a Week drop and a Month click;
   - planned against actual, with the technician starting and finishing on the mobile app, and a break;
   - a live update without a reload;
   - the filters and the details panel.

## 6. Known limitations

- The calendar is built for desktop, so touch dragging is not a goal.
- `get_team_technicians` returns at most 50 technicians, which is enough at demo scale (A-30).
- Free or busy in the assign popover comes from the entries loaded for the visible range. The MGR-7 warning comes from the server and counts accepted orders only.
