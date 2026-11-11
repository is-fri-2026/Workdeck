[STATUS: TODO]

# 003 — Task details screen (technician field work)

> **Ready to implement. No prerequisites remain.** The 12 technician database functions this screen calls are live (migration `supabase/migrations/20261111120000_technician_field_work.sql`, verified 2026-11-11), and `apps/mobile/src/lib/database.types.ts` already includes them. See **Backend reference** below.

## Context

Journey: technician signs in (001) → Home tab (002) → taps **Task details** on an order card → the order opens → he accepts it if needed → when he arrives on site he presses **Start**, and the order moves to `In progress`. From there he works the order on this one screen: break, checklist, photos, note, client signature, and Finish.

Today `app/(main)/orders/[id].tsx` is a stub that only shows the order code passed from Home. This task replaces it with the full screen from the prototype screenshot (Slovenian; the app is English). Requirements covered: TEC-2, TEC-3, TEC-5, TEC-7, TEC-8 (breaks with an order running), TEC-9, TEC-10, TEC-11, TEC-12, TEC-17, TEC-18, TEC-19, A-4, A-5, A-6, A-8, A-12, AC-8, AC-11, AC-21.

## Decisions (from the 15-question interview, 2026-11-11)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Scope | **Whole screen as pictured** works in 003: Start, pause/break, checklist, photos, notes, Finish + signature. |
| 2 | Backend | **Done.** The 12 technician functions were built by Amil (not Esad) in migration `20261111120000_technician_field_work` (decided 2026-11-11, replacing "Esad builds it first"). The user applied it through the Supabase SQL Editor. 003 itself is mobile-only and adds no backend work. |
| 3 | Not yet accepted | **Accept + Decline (with reason) included** (TEC-2, TEC-3). |
| 4 | Map | **Nothing map-related** on this screen (no in-app map, no Google Maps button). |
| 5 | Before Start | Same layout; timer reads `00:00:00` "Not started"; bottom primary button **Start work**, which becomes **Finish service** after Start. Checklist/photos/notes visible but locked until *I* press Start. |
| 6 | Start timing | **Any time** once the order allows it (DB rule: `scheduled` or `in_progress`). No time gate. |
| 7 | Location | **No location check.** No location permission in this task. |
| 8 | Packages | Allowed: `npx expo install` in `apps/mobile`; the root `pnpm-lock.yaml` change is the only allowed change outside `/mobile`. |
| 9 | Timer format | **HH:MM:SS, ticking** every second (live clock). Stored durations elsewhere keep `2 h 30 min`. Shows *my personal* time (Tech.md 8.4). |
| 10 | Missing PRD fields | **All in the top card**: contact number, appointment date/time/duration, other technicians, description, priority, category. The picture's chevron is dropped (nothing to open). |
| 11 | Signature | **Section on the screen + A-12 prompt.** Section under notes opens a full-screen signature screen (pad + signer name, or "No signature" reason). The A-12 prompt opens the same screen. |
| 12 | Late decline (A-6) | Outline **Decline** button beside **Start work** while accepted, not started, and order `waiting`/`scheduled`. Hidden once `in_progress`. |
| 13 | Photos | "+ Add photo" → Camera or Gallery (T-7). Max 3 thumbnails, count `2 of 3`, no `+3` tile. Tap thumbnail → full-size view with **Remove**. |
| 14 | Notes | Explicit **Save note** button with saving / saved / error states. |
| 15 | Delivery | **One file, one go**, one end-of-task report. |

Deviations from the screenshot, decided by the docs (not by the picture):
- Status badge uses Design.md 2.2 tokens (`In progress` = blue `#EFF6FF`/`#2563EB`), not the picture's green.
- Checklist **drag handles are removed** — reordering is not in the PRD; only managers set the list (`set_checklist_items`).
- Header shows the readable order code (A-15, e.g. `WO-00007`), not `#3482`.
- "Quick actions" section is titled **Photos** with the shared count (Design 6.2).
- Contact number is plain text with no call icon (Design 5.8, AC-21).

## Backend reference (live — call exactly these)

All are `supabase.rpc(...)` calls on `public.*` wrappers, executable by `authenticated` only. Errors arrive as `error.message` = one stable code. Identity always comes from the session, never from a parameter.

| RPC | Allowed when | Effect | Returns | Error codes the screen must handle |
| --- | --- | --- | --- | --- |
| `accept_order({ p_order_id })` | My confirmation `pending`; order `waiting` or `in_progress` | Me → `accepted`; status refreshes (→ `scheduled` when the last one accepts) | `null` | `invalid_order_state` |
| `request_decline({ p_order_id, p_reason })` | My confirmation `pending` or `accepted`; order `waiting` or `scheduled` | Me → `decline_requested`; request row; managers get a `decline_requested` notification | `null` | `invalid_input` (blank reason), `invalid_order_state` |
| `start_work({ p_order_id })` | `accepted`, my state `not_started`; order `scheduled` or `in_progress` | Me → `working`; first start moves the order to `in_progress` | `null` | `clock_already_running`, `break_already_open`, `invalid_order_state` |
| `finish_work({ p_order_id })` | My state `working`/`on_break`; order `in_progress` | Ends my open break, me → `finished`, saves `work_seconds` | order status | `invalid_order_state` |
| `start_break()` | No open break | Break linked to my running order; me → `on_break` | break id | `break_already_open` |
| `end_break()` | A break is open | Ends it; me → `working` | `null` | `invalid_order_state` (no open break) |
| `set_checklist_item({ p_item_id, p_done })` | Assigned; order `in_progress` | Tick sets `done_at`/`done_by` (an existing tick is kept); untick clears | `null` | `invalid_order_state`, `order_not_found` |
| `set_my_comment({ p_order_id, p_comment })` | Field edits open* | Saves my trimmed comment (blank → `null`) | `null` | `correction_window_closed`, `invalid_order_state` |
| `add_order_photo({ p_order_id, p_storage_path })` | Field edits open* | Path must be `{company_id}/{order_id}/<file>` and already uploaded to `order-photos`; takes the lowest free slot 1–3 | photo id | `photo_limit_reached`, `invalid_input`, window errors |
| `remove_order_photo({ p_photo_id })` | Field edits open* | Deletes the row (any technician on the order) | storage path → remove from `order-photos` | `order_not_found`, window errors |
| `record_signature({ p_order_id, p_storage_path, p_signer_name })` | Field edits open* | Path already uploaded to `order-signatures`; signer name required; replaces any reason; may complete the order | previous path or `null` → remove from `order-signatures` | `invalid_input`, window errors |
| `record_no_signature({ p_order_id, p_reason })` | Field edits open* | Saves the reason, clears any signature; may complete the order | previous path or `null` → remove from `order-signatures` | `no_signature_reason_required`, window errors |

\* Field edits open = order `in_progress`, or `completed` and now ≤ `corrections_until`. "Window errors" = `correction_window_closed` (completed, window passed) or `invalid_order_state` (any other status).

Every RPC can also return `not_authorized` (no active technician session) and `order_not_found` (order missing **or not assigned to me**).

**Behavior the screen relies on:**
- A-12 detection after `finish_work`: reload the order; `status = 'in_progress'` with `work_orders.finished_at` set and no `order_signatures` row means everyone has finished and a signature or reason is missing.
- `start_break` links the order whose clock is running, so the timer's breaks are the technician's `technician_breaks` rows for this order.
- The app only hides/disables controls; the database makes every decision (Tech.md §1 rule 3).

**Verified 2026-11-11** with rolled-back runs as Amilko Tabakovic on live orders. Accept, decline (+2 manager notifications), blank reason → `invalid_input`, start, second start → `clock_already_running`, break on/off, second break → `break_already_open`, end with no break → `invalid_order_state`, comment, missing photo file → `invalid_input`, finish → returned `in_progress` with `finished_at` set, not-assigned order → `order_not_found`, blank no-signature → `no_signature_reason_required`, reason → `completed` with `corrections_until`, comment inside the window → ok, tick before start → `invalid_order_state`, tick/untick → ok, unknown item → `order_not_found`. Real rows were unchanged afterwards.

## Included behavior

### Screen states (derived from order status × my confirmation × my work state)

| Order status | Me | Screen | Bottom actions |
| --- | --- | --- | --- |
| any | — (order cancelled) | Read-only info card + "This order was cancelled." | none |
| `waiting` / `in_progress` | `pending` | **Pre-accept view** (TEC-2 fields only) | `waiting`: **Decline** + **Accept**; `in_progress`: **Accept** only (DB allows decline only in `waiting`/`scheduled`) |
| any open | `decline_requested` | Pre-accept view + notice "Decline requested. Your manager will decide." | none |
| `waiting` | accepted, not started | Full view, sections locked | **Decline** + **Start work** *disabled* with text "Work can start once everyone assigned has accepted." (A-4) |
| `scheduled` | accepted, not started | Full view, sections locked | **Decline** + **Start work** |
| `in_progress` | accepted, not started | Full view, sections locked | **Start work** (joins the work) |
| `in_progress` | working | Timer ticking + Pause; sections editable | **Finish service** |
| `in_progress` | on break | Timer frozen + Resume; "On break" badge; sections editable | **Finish service** |
| `in_progress` | finished | Final time; checklist, photos, note, signature still editable | none. If everyone finished and no signature/reason: banner "Everyone has finished. Add the client's signature or a reason to complete the order." + button to the signature screen (A-12) |
| `completed` | finished, within `corrections_until` | Checklist read-only; note/photos/signature editable; text "You can correct your note, photos and signature until HH:mm." (TEC-19) | none |
| `completed` | after the window | Fully read-only, legible (Design 5.8) | none |

The app only hides/disables controls; the DB function makes the decision and its error code is shown (Tech.md §1 rule 3).

### Layout, top to bottom (matches the screenshot)

1. **Header** (deep navy, light status bar): Back button, page heading = order code (`WO-00007`, accessibility label "Work order WO-00007"), order **status badge** (existing `StatusBadge`).
2. **Order card** (white, 12 px radius, subtle border):
   - Full view: job title (section heading); client name (building icon); address (pin icon); appointment `Wednesday, 11 November 2026 · 08:00 – 09:00 · 1 h 00 min`; **contact number** as plain text, tap → `Linking.openURL('tel:…')`, no icon/button styling; **other technicians** "With: Tomaž Horvat" from `get_order_team` (row hidden when alone); priority badge (all four levels, labelled) + category badge (icon + label); description (full text, not truncated).
   - Pre-accept view (TEC-2 + A-8 + TEC-18 only): job title, client, address, contact number, priority, date + start time + duration, other technicians. No description/category/checklist/photos/notes/timer.
3. **Work time card** (brand tint): label "Work time"; `HH:MM:SS` (bold, tabular numerals); my **work-state badge** (Design 5.7: Not started / Working / On break / Finished); round brand-blue **Pause** button (→ `start_break`) that becomes **Resume** (→ `end_break`) while on break; no button when not started or finished. Finished shows the server's final `work_seconds`.
4. **Checklist** ("Checklist", count `2 / 3`): RNR Checkbox rows, ≥48 dp touch targets, no drag handles, no error/warning styling for unticked items (Design 5.6). Tap → `set_checklist_item`; the row is disabled while saving (no optimistic update, Tech.md 8.3). Locked unless I've started and the order is `in_progress`. Empty list → muted "No checklist for this order."
5. **Photos** ("Photos", `2 of 3`): "+ Add photo" tile → dialog **Take photo** / **Choose from gallery**; up to 3 thumbnails with consistent crop and radius; at 3 the add tile is disabled with "Photo limit reached." Tap a thumbnail → dialog with the full image and **Remove photo** (confirmation). Upload pipeline per Tech.md 8.4 (resize ~1600 px JPEG ~70 %, upload `upsert: false` to `order-photos/{company_id}/{order_id}/{uuid}.jpg`, then `add_order_photo`; on `photo_limit_reached` or `invalid_input` remove the uploaded file). Remove = `remove_order_photo` → Storage `remove(path)`. Camera permission denied → inline text "Camera access is off. Allow it in Android settings to take photos."
6. **Technician notes**: RNR Textarea, placeholder "Add a note about the work done, findings, or extra parts…", **Save note** button (enabled when changed; saving/saved/error states) → `set_my_comment`. Only my own comment is shown (colleagues' are not readable, DB 4.1).
7. **Client signature**: shows the signature on a white surface + "Signed by <name>", or "No signature: <reason>" (Design 6.2). Buttons **Add signature** / **Replace**. Opens the signature screen.
8. **Bottom action bar** (fixed, safe-area aware): buttons per the state table. **Finish service** opens a confirmation dialog first (PRD 6.4) → `finish_work`, then reloads the order; if `status = in_progress` and `work_orders.finished_at` is set and there's no signature row → open the signature screen in prompt mode (A-12, Tech.md 8.4).

### Dialogs and the signature screen

- **Decline dialog** (pre-accept and A-6): required "Reason" textarea (Zod: trimmed, non-empty), **Cancel** / **Send request** → `request_decline`.
- **Accept**: one tap → `accept_order`, no dialog.
- **Start work**: one tap → `start_work`, no dialog (PRD only requires a dialog for Finish).
- **Signature screen** `orders/[id]/signature`: two modes, "Signature" (signer name input, required (A-12); signature pad; **Clear**; **Save**) and "No signature" (required reason). Scrolling disabled while drawing. Save: base64 PNG → `base64-arraybuffer` → upload to `order-signatures/{company_id}/{order_id}/{uuid}.png` → `record_signature` → remove the returned old path (and remove the new upload if the RPC fails). Reason: `record_no_signature` → remove the returned old path. In prompt mode, a heading explains that the order completes once a signature or reason is saved.

### Data and refresh

- Load the order by **order code** (the route param Home already passes), with my own `order_technicians` row, checklist (by `position`), photos, signature; `get_order_team` for names; my `technician_breaks` overlapping my work interval for the timer; signed URLs (1 h) for photos and signature.
- Poll every **30 s while `in_progress`** (Tech.md 8.3); refetch on app focus; pull-to-refresh.
- Every mutation: `retry: false`, then invalidate the order query and Home's `dashboard-orders`. On `invalid_order_state` also refetch so the screen shows the new state.
- Loading skeleton; load error with **Try again**; order not visible/found → "This work order isn't available." + Back.
- Errors from RPCs are mapped to English in `errors.ts`: `invalid_order_state`, `invalid_input`, `clock_already_running` ("You're already working on another order. Finish it before starting this one."), `break_already_open`, `photo_limit_reached`, `correction_window_closed`, `no_signature_reason_required`, `not_authorized`, `order_not_found` (also means "no longer assigned to you"), network, generic. Shown inline with the existing `Alert` component near the action that failed.

## Excluded behavior

- In-app map, route, and the Google Maps button on this screen (decision 4; Home keeps its "Show route").
- Breaks **without** an order running (TEC-8 second half) — no entry point on this screen.
- Checklist reordering, adding or editing items (manager only).
- Location check or time gate on Start.
- Seeing colleagues' comments, work time or states (DB 4.1).
- Push notifications and opening an order from a notification tap.
- Any manager behavior (finish on behalf, decide declines).
- **Any backend change.** The functions above are final for 003; Edge Functions and the web copy of `database.types.ts` are out of scope.
- Changes outside `apps/mobile`, except the root `pnpm-lock.yaml` from package installs.

## Acceptance criteria

1. Tapping **Task details** on Home opens this screen for that order, with the header code and status badge matching the order.
2. A **pending** order shows only the TEC-2/A-8/TEC-18 fields; **Accept** sets my confirmation to `accepted` (and the order to `Scheduled` if I was the last); **Decline** requires a reason and sets `decline_requested`, after which the screen shows the "Decline requested" notice and no actions.
3. An accepted order whose status is **Waiting** shows **Start work** disabled with the A-4 explanation; **Decline** is available (A-6).
4. On a **Scheduled** order, one tap on **Start work** moves the order to **In progress**, sets my state to `working` with a server `started_at`, the badge turns "In progress", and the timer starts ticking from `00:00:00`.
5. On an **In progress** order a colleague started, **Start work** joins: my clock starts, the order clock does not reset.
6. With a clock running on another order, Start shows the `clock_already_running` message and nothing changes.
7. **Pause** freezes the timer and shows "On break"; **Resume** continues it; the displayed time excludes the break (matches `personal_work_seconds`).
8. Ticking a checklist item persists (visible after leaving and reopening, and to a colleague within ~30 s); the count updates; unticked items never block Finish (AC-8).
9. Photos: camera and gallery both add a photo; the count shows `n of 3`; a 4th is impossible from the UI and a concurrent 4th is rejected with the limit message (AC-11); Remove deletes the row and the file.
10. **Save note** persists my comment; after reopening, the note is shown.
11. Signature: saving with a signer name stores and displays it; "No signature" with a reason stores and displays the reason; replacing removes the old file.
12. **Finish service** asks for confirmation, stops my clock, shows the final time. If I'm the last to finish and there's no signature/reason, the signature screen opens in prompt mode; saving it moves the order to **Completed**.
13. On a Completed order inside the 1-hour window, note/photos/signature are editable and the checklist is read-only; after the window everything is read-only but legible.
14. The contact number is plain text with no call icon; tapping it hands the number to Android (AC-21).
15. All text is English; all colors come from Design.md tokens; touch targets ≥48 dp; times are 24-hour Ljubljana time.

## Architecture and design decisions

- **Routes**: replace `app/(main)/orders/[id].tsx` with `app/(main)/orders/[id]/index.tsx` and add `app/(main)/orders/[id]/signature.tsx`; update the screen names in `app/(main)/_layout.tsx`. Home's `router.push({ pathname: '/orders/[id]', … })` keeps working.
- **State logic is pure**: `src/features/order-details/screen-state.ts` derives which sections/actions are visible/enabled from (status, confirmation, work_state, corrections_until, now). Components only render it.
- **Timer math is pure**: `src/features/order-details/work-time.ts` mirrors `private.personal_work_seconds` (elapsed minus overlapping breaks, open break counts to now). A 1 s `setInterval` runs only while `working`; the value is always recomputed from server timestamps (Tech.md 8.4).
- **Data**: TanStack Query hooks in `src/features/order-details/queries.ts` and `mutations.ts`; upload helpers in `upload.ts`. Reuse `supabase` (`src/lib/supabase.ts`), `useAuth`, `queryClient` patterns from `src/features/orders/queries.ts`. RPC argument and return types come from the generated `Database['public']['Functions']`.
- **Reuse**: `StatusBadge`, `PriorityBadge` (extended or a sibling for Normal/Low on this screen), `CategoryIcon` labels, `Card`, `Button`, `Badge`, `Alert`, `AlertDialog`, `Input`, `Skeleton`, `Text`, `Icon`, `colors.ts`, `formatTimeRange`/`formatLongDate`, the back-button pattern from the stub, the skeleton/error pattern from `dashboard-states.tsx`.
- **New RNR components** via the RNR CLI: `checkbox`, `textarea`, `dialog`.
- **Shared-copy files** (Tech.md 5.3): additions to `labels.ts` (work state, confirmation labels as `Record`s over enums), `errors.ts` (RPC codes), `time.ts` (`formatClock`, `formatDuration`). The web copies don't exist yet, so there's nothing to sync now; noted as a limitation.
- **IDs**: `src/lib/uuid.ts` builds a v4 UUID from `crypto.getRandomValues` (already polyfilled by `react-native-get-random-values`) for Storage file names.
- **Native packages** (all listed in Tech.md 2.3): `expo-image-picker`, `expo-image-manipulator`, `expo-file-system`, `react-native-webview`, `react-native-signature-canvas`, `base64-arraybuffer`. Add the `expo-image-picker` config plugin in `app.config.ts` (camera permission, microphone off).

## Implementation steps

1. **Install**: from `apps/mobile`, `npx expo install expo-image-picker expo-image-manipulator expo-file-system react-native-webview`, then `pnpm add react-native-signature-canvas base64-arraybuffer`; RNR CLI `add checkbox textarea dialog`; add the image-picker plugin to `app.config.ts`; rebuild the dev client (`npx expo run:android`).
2. **Shared libs**: `labels.ts`, `errors.ts` (+ `rpcErrorMessage(error)`), `time.ts` (`formatClock`, `formatDuration`), `uuid.ts`.
3. **Pure logic + tests**: `work-time.ts`, `screen-state.ts`; unit tests (max 4, see Verification).
4. **Data layer**: `queries.ts` (order by code, team, my breaks, signed URLs, 30 s polling), `mutations.ts` (12 RPC hooks from the Backend reference, with invalidation), `upload.ts` (photo pipeline, signature upload, cleanup on failure).
5. **Routes**: move the stub to `orders/[id]/index.tsx`, add `orders/[id]/signature.tsx`, update `(main)/_layout.tsx`.
6. **Components** in `src/features/order-details/`: `order-header`, `order-info-card`, `work-timer-card`, `checklist-section`, `photos-section` (+ add-photo dialog, photo viewer dialog), `notes-section`, `signature-section`, `action-bar`, `decline-dialog`, `finish-dialog`, `details-states` (skeleton / error / not found), `signature-pad` (used by the signature route).
7. **Wire** the screen: state table → sections and actions; pull-to-refresh; A-12 prompt after Finish.
8. **Verify** (below), then write the end-of-task report.

## Verification

1. **Static**: `pnpm typecheck` and `pnpm lint` pass clean; paste the real output.
2. **Unit tests** (`pnpm vitest run <file>`), 4 max:
   - `work-time.test.ts`: personal seconds subtract a closed break and an open break overlapping the interval.
   - `time.test.ts` (existing file): `formatClock` (e.g. 5055 s → `01:24:15`) and `formatDuration` (`2 h 00 min`, `2 h 30 min`).
   - `screen-state.test.ts`: Start availability across Waiting / Scheduled / In progress / pending / declined.
   - `screen-state.test.ts`: edit permissions across working, finished, Completed inside and after `corrections_until`.
3. **Live evidence**: this task adds no API route or server action and no backend change, so there is no `scripts/verify.ts`. After the manual QA, query `work_orders`, `order_technicians`, `order_checklist_items`, `order_photos`, `order_signatures`, `technician_breaks` and `storage.objects` for the orders used via Supabase MCP and paste the real rows.
4. **Manual QA** (camera, gallery, signature pad, timer ticking, dialer hand-off, layout) goes in the end-of-task report as numbered click-through steps with expected results, one per acceptance criterion. QA uses the test technician's orders. Existing ones cover the main states: WO-00007 Scheduled, WO-00009 and WO-00008 pending, and WO-00003 In progress with a colleague working. Any other state needed (for example two technicians for the A-12 prompt) is created by a manager in the web app as part of the QA steps.

End-of-task report order (Claude.md): what changed · files changed · checks run with real output · manual QA checklist · known limitations · not verified.

No commits, pushes or merges — the user does that.

## Manual QA

 Everything below needs a device. Rebuild the dev client first (`npx expo run:android`), then `npx expo start --dev-client -c`. Orders: WO-00007 Scheduled, WO-00008/WO-00009 pending, WO-00003 In progress with a colleague working.


9. Tick a checklist item. Expected: count updates (`n / total`). Leave and reopen: still ticked. A colleague sees it within about 30 s. Finish with unticked items: not blocked. (AC 8)
10. Photos: **Add photo** → **Take photo**, then → **Choose from gallery**. Expected: thumbnails appear, count `2 of 3`. At 3 the add tile is disabled with "Photo limit reached." Tap a thumbnail → **Remove photo** → confirm. Expected: nested confirmation opens and works on Android; photo disappears. Deny camera permission once: "Camera access is off. Allow it in Android settings to take photos." (AC 9)
14. Two-technician order (manager creates it in web): finish as the last technician with no signature. Expected: signature screen opens in prompt mode with the "order completes once…" notice. Save a signature: order becomes Completed. (AC 12)
15. On a Completed order inside the 1-hour window: note, photos, signature editable; checklist read-only; text "You can correct your note, photos and signature until HH:mm." After the window: everything read-only but legible. (AC 13)

Then query `work_orders`, `order_technicians`, `order_checklist_items`, `order_photos`, `order_signatures`, `technician_breaks`, `storage.objects` for the orders used and paste the real rows (Verification step 3).