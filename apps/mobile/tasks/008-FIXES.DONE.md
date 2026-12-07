[STATUS: DONE]

# 008 — Mobile fixes from review

## 1. Goal

This task applies reviewer feedback to the technician app (tasks 002–007). The changes are mainly visual polish. Four small features are added:

- a priority filter on Home
- a Help & support screen
- a status legend in Calendar
- a button that opens the order you're working on

One Edge Function bug is fixed (the error shown when an email is already taken).

There is **no database schema change**. Specializations already exist in `profiles.specializations`. The web app sets them, and this task only shows them.

The interface stays in English (AC-19). The Slovenian review items are listed below with their English wording.

| # | Fix (from review) | Where |
| --- | --- | --- |
| F1 | Show the client company's initials instead of a generic icon on task cards | Home order card |
| F2 | State clearly that Home lists today's orders | Home heading |
| F3 | Month days are too cramped after picking another month | Calendar month picker |
| F4 | Phone icon next to the contact number, and the number underlined so it looks tappable | Order details |
| F5 | "In progress" vs "Scheduled" is confusing; explain the difference | Calendar |
| F6 | "Save note" button is too tall | Order details |
| F7 | Blue buttons get bold text | Global |
| F8 | Task name and phone number in bold | Cards, order details |
| F9 | Implement "Help & support" | Profile |
| F10 | Buttons stand out too much; smaller label text, calmer look | Global |
| F11 | Unread notifications get a stronger blue, not light blue | Notifications |
| F12 | Avatar on the left, and larger | Profile |
| F13 | "Technician" and the name beside the avatar; company, email and phone behind an (i) on the far right under the bell, the company with a building icon like the other lines | Profile |
| F14 | Sign out button is red | Profile |
| F15 | Technician profile shows up to 3 specializations, in the navy area | Profile |
| F16 | Profile shows the Workdeck bar like the other tabs, with the title "My profile" under it | Profile |
| F17 | "Workdeck" is always bold | Global |
| F18 | Taken email shows "This email address is already in use.", not "Something went wrong. Try again." | Change email |
| F19 | Colored Assigned and Completed counters | Home header |
| F20 | Whole card red for an urgent order | Home and Calendar cards |
| F21 | At least basic fade-in/fade-out animations, and smooth switching between tabs | Global |
| F22 | Average time per order and work hours shown exactly, not rounded | Statistics |
| F23 | Priority filter opens in a popup | Home |
| F24 | Most urgent orders first | Home |
| F25 | The navy area at the top is the same height on every tab, and the heading sits at the same place on each | Home, Calendar, Statistics, Profile |
| F26 | Popups don't squeeze their buttons or break words, also with a larger display size or font in Android settings | All popups |
| F27 | You can't start an order while another one is active, so add a button at the bottom right (above the Profile tab) that opens the active order | Home, Calendar |
| F28 | The month selector sits under the "Calendar" title, with the week under it, for a cleaner header | Calendar |

## 2. Conflicts with the current docs

| Doc rule | Fix | Resolution |
| --- | --- | --- |
| PRD A-9, AC-21, design.md 5.8: contact number is plain text, "do not add a call icon", not styled as a link | F4 | The fix wins. Update all three in Step 1, and Tech.md 8.4. Tapping still hands the number to Android. |
| design.md 5.1: destructive (red) treatment is only for irreversible actions | F14 | The fix wins. Add Sign out as a named exception in 5.1. |
| design.md 5.1: primary button has a "white semibold label" | F7 | The fix wins. Primary labels are bold. |
| design.md intro and rule 9.6: the document prescribes no layout | F25, F28 | The tab headers must line up across tabs, so section 5.10 is the one named exception. |
| design.md rule 9.3: status, priority and category colors stay separate | F19 | The Completed counter borrows the Installation green as a named exception in 5.10 (decision 8). |

## 3. Confirmed decisions (with Amil, 2026-12-04)

Items 1–5, 11 and 16 are PRD section 13 decisions A-70 to A-76, in their own table after `main`'s A-20 to A-69.

1. **Home sorting (F24):** open orders first, then completed ones. Within each group, sort by priority (Urgent → High → Normal → Low), then by appointment start, ascending. Calendar keeps its time order.
2. **Home filter (F23):** filters by priority only, with multi-select over Urgent, High, Normal and Low.
   - It opens in a popup (dialog). The selection applies immediately and lives in screen state, so it resets when the app restarts.
   - The Assigned/Completed/Open counters always count all of today's orders, ignoring the filter.
3. **Help & support (F9):** a new profile menu item that opens a screen with a fixed Workdeck support email and phone, both tappable.
   - The values are **placeholders** in one constants file, to be replaced before release: `support@workdeck.si`, `+386 00 000 000`.
   - It is story TEC-20.
4. **Status legend (F5):** labels stay as they are. An info button in the Calendar header opens a popup that explains each status a technician can see. It also says that the status belongs to the whole order, not only to them.
5. **Exact durations (F22):** the Statistics "Work hours" and "Average time per order" values show seconds, e.g. `1 h 05 min 32 s`, `45 min 10 s`, `32 s`. Planned and estimated durations elsewhere keep `formatDuration`.
6. **Client initials (F1):**
   - The tile on the left of the Home card shows the client's initials, keeping its category color.
   - The category icon moves next to the job title, replacing the hard-coded wrench, so the category stays visible.
   - A client name with no letter or digit left after dropping legal forms shows the category icon in the tile instead.
   - The Calendar card has no left tile and is unchanged.
7. **Urgent card (F20):** light red fill `#FEF2F2` and a red `#DC2626` border, from the design.md Urgent palette.
   - It applies to the Home and Calendar cards when priority is Urgent and status is not Completed.
   - Text colors don't change.
8. **Counters (F19):** Assigned uses a brand-blue tile and Completed a green tile (`#15803D`, the Installation foreground). Both have white numbers and white labels, so the small labels reach 5.2:1 and 5.0:1. Open stays as it is. White on the Completed status green `#059669` would reach only 3.8:1.
9. **Buttons (F7, F10, F6):**
   - Every button label is 14 px. Primary (blue) and destructive labels are bold; the others are semibold.
   - Variants lose their drop shadow. The only exception is the floating active-order button (item 16), which keeps a soft shadow because it floats over the list.
   - Main action buttons, including the buttons in popups, are 48 dp tall (design.md: Android touch targets are at least 48 dp).
   - "Save note" becomes a compact 40 dp button, right-aligned, with `hitSlop` so its tap area is still 48 dp.
10. **Animations (F21):**
    - Screens and tabs fade between each other.
    - When switching tabs, the new tab fades in over the old one in about 200 ms (ease-in-out), and the old one fades out only once it is covered. So the screen never dims through the background, which the library's plain cross-fade does.
    - Loaded content fades in (lists, cards, statistics, order details), and the expanded actions of an order card fade in and out, in 150–200 ms.
    - Motion is off when Android's reduce-motion setting is on (design.md 7).
11. **Specializations (F15):** read-only on mobile. Up to 3 tags are shown in the Profile navy area, beside the avatar, and hidden when there are none. Only a manager sets them, in the web app. The database allows 1 to 3 distinct tags of up to 50 characters per technician.
12. **Unread notifications (F11):** the row fill changes from `bg-brand-tint` (#EFF6FF) to `bg-primary/15`, with a 4 px brand-blue left border. The bold title and the blue dot stay.
13. **Tab headers (F25):**
    - Home, Calendar, Statistics and Profile have navy headers of the same height. The height is set by the tallest of Home, Calendar and Statistics (in practice Home, about 212 dp of content).
    - Profile follows that height but never sets it, so it can't make the other tabs taller.
    - Every header starts with the Workdeck bar (logo, "Workdeck", bell), and its 24 sp bold heading sits 16 dp below it, so the heading is at the same place on every tab.
    - Statistics moves its Today / This week / This month switch into the navy header, so its header is as tall as the others without empty space.
14. **Profile layout (F12, F13, F15, F16):**
    - **Navy area:** the Workdeck bar, then "My profile", then the 96 dp avatar. To its right: the role badge ("Technician"), the name, and up to 3 specialization tags.
    - **Fitting the shared height:** the name stays on one line and ends with "…" when it is too long; TalkBack still reads the full name. The tags stay on one line and scroll sideways.
    - **Details:** an (i) button on the far right, under the bell and on the "My profile" line, opens a "My details" popup with company (building icon), email and phone. There is no separate details section on the screen. The menu items, Help & support and Sign out are otherwise unchanged.
15. **Calendar header (F5, F28):**
    - From the top: the Workdeck bar, "Calendar" with the (i) button on the right of the same line, the month button, then the week.
    - The month button is 32 dp high with a 48 dp tap area (`hitSlop`), so the header stays within Home's height. It grows only when a large font needs more room.
16. **Active-order button (F27):**
    - While the technician's clock runs on an order, or they are on a break from it, Home and Calendar show a floating button at the bottom right, above the tab bar, that opens that order.
    - It is a blue pill with a timer icon and "Active order", or a coffee icon and "On break" during a break.
17. **Popups (F3, F26):**
    - A popup, including a confirmation (alert) popup, spans the screen width minus 16 dp on each side, up to 512 dp. Its content never sets the width.
    - Day circles in the month picker are 36 dp, but narrower on narrow screens.
    - The text of the two 7-column rows, the Calendar week strip and the month picker's day grid, grows with the system font size only up to 1.3×, so a weekday or a day number never breaks inside its column.
18. **Links (F4, F9):** when no app on the phone can open a `tel:` or `mailto:` link (no dialer, no mail app), a muted line under the tapped item reads "No app on this phone can open this." This applies to the order contact number and the two Help & support rows.

## 4. Implementation

No new dependencies: Reanimated 4 is already installed and used in `src/components/ui/dialog.tsx`. No migration.

### Step 1: Documentation

- **`docs/PRD.md`:**
  - Rewrite A-9 and AC-21: the contact number has a phone icon, is bold and underlined, and tapping it hands the number to Android.
  - Update TEC-17 to match.
  - Add TEC-20, Help & support.
  - Add decisions A-70 to A-76 from section 3 (items 1–5, 11 and 16) in their own table, introduced as coming from this review.
- **`docs/design.md`:**
  - Intro and rule 9.6: section 5.10 is the one place that fixes layout.
  - 3.3: "Workdeck" is always bold.
  - 5.1: 14 px labels, bold primary and destructive labels, no shadow except on the floating button, and compact secondary actions at 40 dp with a 48 dp hit area. Also Sign out as a destructive exception.
  - 5.8: the new contact-number rule.
  - 5.9: the urgent card and the unread row.
  - 5.10: tab headers, heading position, the Calendar and Profile headers, the Home counters, the 7-column rows, and popup width.
  - 7: screen, tab and content fades.
  - 8: the exception for exact durations in statistics.
- **`docs/Tech.md`:** 8.1 routes, 8.3 the active-order query, 8.4 the contact number, 11 exact durations.
- **`docs/db.md`:** section 9, the `change-email` steps.

### Step 2: Shared UI

- **Buttons (`src/components/ui/button.tsx`):**
  - Set the label base in `buttonTextVariants` to `text-sm font-semibold`. Default and destructive variants add `font-bold`. Remove `shadow-sm shadow-black/5` from the variants.
  - At every call site, remove the label override `text-base font-semibold`, so the label inherits from `TextClassContext`. Keep color-only classes, such as `text-muted-foreground` on ghost buttons and `text-destructive`.
  - Call sites:
    - `app/_layout.tsx`, `app/(auth)/sign-in.tsx`, `app/change-password.tsx`, `app/(main)/account/*`
    - `app/(main)/notifications.tsx`, `app/(main)/orders/[id]/signature.tsx`
    - `src/features/calendar/month-picker-dialog.tsx`, `src/features/dashboard/dashboard-states.tsx`
    - `src/features/order-details/{action-bar,decline-dialog,details-states,finish-dialog,notes-section,photos-section,signature-pad,signature-section}.tsx`
    - `src/features/orders/order-card-actions.tsx`, `src/features/profile/sign-out-button.tsx`
- **Brand name (F17):**
  - `src/components/brand-bar.tsx`: the logo, "Workdeck" in `font-bold`, and the bell. It is the top line of every tab header.
  - Add `src/components/brand-text.tsx`. It renders a string and wraps each "Workdeck" in a nested `<Text className="font-bold">`.
  - Use it where "Workdeck" sits inside running text: the sign-out dialog title, `src/features/connection/offline-screen.tsx`, the `notTechnician` error on sign-in, and the Help intro.
  - `auth-scaffold.tsx` and the sign-in headline are already bold.
- **Tab header (F25):** add `src/components/tab-header.tsx`, the navy header with the standard padding.
  - Each header measures its own content, and all of them use the tallest as their minimum height. So they match at any font or display size, and nothing is clipped. The tallest value lives in a small module store read with `useSyncExternalStore`, and it only grows while the app runs.
  - A `follow` prop (Profile) uses the shared height without reporting its own.
- **Popups (F3, F26):**
  - `src/components/ui/dialog.tsx` exports `DIALOG_FRAME` (`width: '100%'`, `alignItems: 'center'`, 8 dp side padding), the style of the inner animated wrapper. With the overlay's `p-2`, a popup keeps 16 dp on each side. `DialogContent` uses `w-full max-w-lg`.
  - **Cause:** without a width, the wrapper shrank to its widest child, so `DialogContent`'s `w-full` resolved to the title's width. Rows of `flex-1` cells and buttons, which have no width of their own, were squeezed.
  - `src/components/ui/alert-dialog.tsx` uses the same `DIALOG_FRAME` and `w-full max-w-lg`, so confirmations match the other popups. `max-w-[calc(100%-2rem)]` is dropped from both, because NativeWind may not apply mixed-unit `calc()` on Android.
  - `AlertDialogAction` and `AlertDialogCancel` give their label only the variant's text classes. Their `className` sizes the button (`h-12`), and a height on the label pushed its text off centre.
  - `DialogTitle` has `pr-8`, so every title stays clear of the close button, and no longer sets `leading-none`, so titles keep the line height of design.md 3.2 and don't clip at large font sizes. Call sites don't repeat title classes.
- **Fade wrapper (F21):**
  - Add `src/components/fade-in-view.tsx`: an `Animated.View` with `entering={FadeIn.duration(200)}` and `exiting={FadeOut.duration(150)}`, both `.reduceMotion(ReduceMotion.System)`, the same pattern as the dialog overlay.
  - Wrap these in it: the loaded Home list, the Calendar day list, the Statistics cards and chart, the notifications list, the order details content, and `order-card-actions.tsx` when expanded.
- **Transitions (F21):**
  - Add `animation: 'fade'` to the Stack `screenOptions` in `app/_layout.tsx`, `app/(auth)/_layout.tsx` and `app/(main)/_layout.tsx`.
  - In `app/(main)/(tabs)/_layout.tsx`, add `animation: 'fade'` with a custom `sceneStyleInterpolator` and a 400 ms linear `transitionSpec`.
    - The focused tab is drawn on top. Opacity follows progress over `[-1, -0.5, 0, 0.5, 1] → [0, 1, 1, 1, 0]` with ease-in-out.
    - So the new tab fades in during the first half while the old one stays opaque, and the old one fades out under it in the second half.
    - Use `useReducedMotion()` to set `animation: 'none'` when reduce motion is on, because the tab fade runs in React Native's `Animated`, which ignores that setting.
- **Links (decision 18):** add `src/lib/open-url.ts` with `useOpenUrl()`. It calls `Linking.openURL` and returns `failed` when the promise rejects. The message is `errorMessages.noAppForLink` in `src/lib/errors.ts`.

### Step 3: Home (`app/(main)/(tabs)/home.tsx`, `src/features/dashboard/*`)

- **Header (F25):** `dashboard-header.tsx` renders inside `TabHeader`.
- **Heading (F2):**
  - The heading becomes `Today's work orders (N)`.
  - With a filter on, it reads `Today's work orders (shown of total)`.
- **Sorting (F24):**
  - Add `sortHomeOrders(orders)` to `dashboard-logic.ts`, following decision 1. `DashboardOrder` carries `priority` and `scheduled_start`.
  - Apply it to the query result in `home.tsx`. The query in `src/features/orders/queries.ts` keeps its shape, because Calendar shares it. It orders by `scheduled_start`, then `id`, so orders with the same start keep their order on every refetch. The Calendar week query does the same.
- **Filter (F23):**
  - Put an outline icon-and-label button, "Filter", on the right of the heading row. It shows a count when a filter is active.
  - The button opens a `Dialog` titled "Filter by priority", in the new file `priority-filter-dialog.tsx`.
    - 4 rows using `src/components/ui/checkbox.tsx` (Urgent, High, Normal, Low). The whole row is the touch target.
    - "Clear" and "Done" buttons with single-line labels.
  - Add `filterByPriority(orders, selected)` to `dashboard-logic.ts`. Nothing selected shows everything.
  - When the filter hides every order, show `OrdersEmpty` with "No work orders match this filter" and a "Clear filter" button.
- **Client initials (F1):**
  - Add `clientInitials(name)` to `dashboard-logic.ts`:
    - Drop the legal forms `d.o.o.`, `d.d.`, `s.p.`, `k.d.` and `d.n.o.`, case-insensitive, also written with spaces (`d. o. o.`) or without the last dot.
    - Only cased letters and digits count, so quotes, punctuation and emoji never become an initial.
    - Take the first letters of the first two remaining words, or the first 2 letters of a single word. Keep diacritics and uppercase the result. Return `''` when nothing is left.
    - Examples: "Hotel Central d.o.o." → "HC", "Čermelj Đuro d.o.o." → "ČĐ", "FRI" → "FR", "Petra Kos" → "PK", "Petrol d. o. o." → "PE", "🔧 Servis Kos" → "SK", "d.o.o." → "".
  - In `order-card.tsx`, the left tile (`ClientInitialsTile` in `src/features/orders/category-icon.tsx`) keeps the category colors and shows the initials (`text-base font-bold`, one line, growing at most 1.3× because the tile is a fixed 48 dp square), or the category icon when the initials are empty.
  - `CategoryGlyph` replaces the hard-coded `Wrench` next to the job title.
- **Bold task name (F8):** the job title on the Home card becomes `font-bold`, as on the Calendar card and in order details.
- **Urgent card (F20):**
  - Add `urgentCardClass(priority, status)` to `order-badges.tsx`. It returns `bg-priority-urgent border-priority-urgent-foreground` when `priority === 'urgent' && status !== 'completed'`.
  - `order-card.tsx` and `src/features/calendar/calendar-order-card.tsx` merge it into the `Card` class. `cn`/twMerge replaces `bg-card` and `border-border`.
- **Counters (F19):** `StatTile` in `dashboard-header.tsx` takes a `className`. Assigned gets `bg-primary`, Completed gets `bg-category-installation-foreground` (`#15803D`), and a colored tile's label is `text-white`.
- **Active order (F27):** see Step 5.

### Step 4: Order details (`src/features/order-details/*`)

- **Phone (F4, F8):**
  - In `order-info-card.tsx`, add a 16 px `Phone` icon in `text-primary`, matching the other info rows.
  - The number becomes `text-sm font-bold text-primary underline`. Keep the `Pressable` with a 48 dp minimum height and `tel:`, opened through `useOpenUrl()`, with the "No app" line under it when it fails.
  - Update the code comment that cites the old rule.
  - In the date line, the time range and the duration use non-breaking spaces, so they never wrap in the middle (the emulator showed "2 / h 15 min").
- **Task name (F8):** the job title in `order-info-card.tsx` changes from `font-semibold` to `font-bold`.
- **Save note (F6):** in `notes-section.tsx`, the button becomes `h-10 px-4` with `hitSlop={4}` and sits on the right, with the "Saved" label on the left. The row is `min-h-12`, because Android ignores `hitSlop` outside the parent view.
- **Mutations (F27):** every field-work mutation in `mutations.ts` also invalidates `['active-order']`.

### Step 5: Calendar (`src/features/calendar/*`)

- **Header (F25, F28, F5):** `calendar-header.tsx` renders inside `TabHeader`, in this order:
  - `BrandBar`.
  - "Calendar" as a 24 sp heading with `mt-4` and `pr-14`.
  - The `Info` button (`size-12`, accessible name "What the statuses mean"), absolutely positioned at the right and centred on the heading line: 48 (bar) + 16 (margin) + 16 (half the 32 dp line) − 24 (half the button) = 56, `top-14`. It is a child of the header column, so the whole 48 dp target receives touches. At 2× font the heading line is about 40 dp on Android 14, so the button sits about 4 dp above centre and ends at 104 dp, well above the month button.
  - The month button: `min-h-8` with `hitSlop` 8 dp above and below, also a direct child of the header column.
  - The week strip with `mt-3`.
  - The header comes to 48 + 16 + 32 + 32 + 12 + 70 = 210 dp of content, within Home's 212.
- **Seven-column rows (F3, F26):** `DAY_COLUMN_MAX_FONT_SCALE = 1.3` in `calendar-logic.ts` is the `maxFontSizeMultiplier` of the week strip's weekday and day number (both one line) and of the month picker's weekday headers and day numbers. At 2× font "Wed" would need about 50 dp in a 43 dp chip on a 360 dp screen; at 1.3× it needs about 33 dp.
- **Month picker (F3, F26):** applies to the day step of `month-picker-dialog.tsx`.
  - Each `DayCell` stays a `flex-1 h-12` press area with `px-0.5`. The selected and today markers are a centred circle, `aspect-square max-h-9 w-full max-w-9` (selected `bg-primary`, today `border border-primary`), with the dot below it. 36 + 2 (gap) + 4 (dot) = 42 dp fits the 48 dp cell. `max-h-9` is needed because Yoga takes the aspect-ratio height from the full cell width before `max-w-9` applies; without it the marker measured 36 × 46 dp on the emulator (an oval), with it 36 × 36 dp.
  - The grid rows use `gap-2`.
  - Check on a 360 dp-wide screen.
- **Status legend (F5):** the `Info` button opens `status-legend-dialog.tsx`, a `Dialog` listing each status with its `StatusBadge` and one sentence:
  - **Waiting:** "Someone on the order still has to accept it."
  - **Scheduled:** "Everyone has accepted. Work hasn't started yet."
  - **In progress:** "Someone has pressed Start. Work is underway."
  - **Completed:** "All technicians have finished and the order is signed off."
  - Below the list, add the footnote: "The status is for the whole order. Your own progress is on the order details screen."
- **Urgent card (F20):** see Step 3.
- **Active order (F27), on Home and Calendar:**
  - Add `src/features/orders/active-order.ts` with `useActiveOrder()` and the `ActiveOrder` type. It reads my `order_technicians` row whose `work_state` is `working` or `on_break`, with the order's `id` and `order_code`. RLS limits the rows to my own, and the unique index `order_technicians_one_running_clock` allows only one.
  - Add `src/features/orders/active-order-button.tsx`, the pill from decision 16. It takes the active order and renders nothing without one:
    - an `Animated.View` 16 dp from the bottom right of the screen, with a 200 ms fade in and 150 ms fade out
    - `shadow-lg`
    - it opens `/orders/[id]` with the order code
  - Home and Calendar refetch it on focus and on pull-to-refresh, and use `pb-24` on the list while the button shows.

### Step 6: Statistics (F22, F25)

- Add `formatDurationExact(totalSeconds)` to `src/lib/time.ts`:
  - `1 h 05 min 32 s`, `45 min 10 s`, `32 s`.
  - Minutes and seconds are zero-padded after a larger unit. It floors and never returns a negative value.
- Use it for "Work hours" and "Average time per order" in `app/(main)/(tabs)/statistics.tsx`. `formatDuration` stays for planned and estimated durations.
- `statistics-header.tsx` renders inside `TabHeader` and holds the period switch, styled for navy:
  - Track: `bg-white/10`.
  - Selected segment: `bg-primary` with a bold white label.
  - Other segments: `text-white/80`.
  - Labels are centred and wrap to a second line instead of being cut off ("This month" no longer fits a third of the width at 1.3× font).

### Step 7: Notifications (F11)

- In `notification-row.tsx`, the unread style changes from `bg-brand-tint` to `bg-primary/15 border-l-4 border-l-primary`. Keep the bold title and the dot.

### Step 8: Profile and Help & support

- **Header (F12, F15, F16, F25)** in `profile-header.tsx`, using `TabHeader follow`:
  - `BrandBar`, then "My profile" (`text-2xl font-bold`, `mt-4`, `pr-14`).
  - Then a row with the avatar, enlarged from `size-20` to `size-24`, with `text-3xl` initials.
  - Beside the avatar, a left-aligned column:
    - the role badge
    - the name: `text-2xl font-bold`, `numberOfLines={1}` (ends in "…"). `adjustsFontSizeToFit` is not used: Android ignores `minimumFontScale`, and React Native's Text view config drops Android's `minimumFontSize`, so a long name could shrink to 4 dp.
    - up to 3 specialization tags (`bg-white/10`, `text-xs font-medium text-white`) in a horizontal `ScrollView`, hidden when there are none
  - The content is 48 + 16 + 32 + 12 + 96 = 204 dp, within the shared height.
- **Details (F13):**
  - In `profile-header.tsx`, an `Info` button (`size-12`, accessible name "My details: company, email and phone") is absolutely positioned at the right, centred on the "My profile" line (`top-14`, same arithmetic as Calendar), so it sits under the bell and adds no row.
  - It opens `src/features/profile/profile-details-dialog.tsx`, a `Dialog` titled "My details" with company (`Building2`), email (`Mail`) and phone (`Phone`). Each line is one accessible element ("Company: …").
  - The popup shows a skeleton while loading, and "We couldn't load your details." when loading failed. The screen keeps its error and retry above the menu.
  - The query in `src/features/profile/queries.ts` selects `specializations` as well.
- **Sign out (F14):** `sign-out-button.tsx` uses `variant="destructive"` with a white icon and a bold label. The dialog's Cancel and confirm buttons are `h-12`; the confirm button is destructive, and the title uses `BrandText`.
- **Help & support (F9):**
  - Add `src/lib/support.ts` with `SUPPORT_EMAIL` and `SUPPORT_PHONE`, marked as placeholders.
  - Add the screen `app/(main)/account/help.tsx`, using `AccountScaffold` with the title "Help & support". It has one line of intro ("Questions or problems with the app? Contact Workdeck support.") and two rows, each an icon plus a bold underlined value, opened through `useOpenUrl()`:
    - Email, opening `mailto:`
    - Phone, opening `tel:` without spaces
  - Register the screen in `app/(main)/_layout.tsx`.
  - Add a `ProfileMenuItem` "Help & support" with the `LifeBuoy` icon after "Change email" in `profile.tsx`.

### Step 9: Change email (F18)

- **Cause:** `admin.updateUserById` with an email that another account already uses fails on the `auth.users` unique email index. The error has no Auth code (function logs: `Email update failed: undefined`). So `supabase/functions/change-email/index.ts` returned 500 `unexpected`, and the client showed the generic message.
- **Fix in the function:**
  - After the password check and before `updateUserById`, query `profiles` with the admin client for the normalized email on another `id`. If found, return 409 `email_exists`.
  - If `updateUserById` still fails without a known code, look the address up again: another account may have claimed it between the lookup and the update. If it is now taken, return 409 `email_exists`.
  - The lookup runs after the password check, so only a caller who knows the account's password can learn that an address is taken.
  - `profiles.email` mirrors `auth.users.email`, so this covers every account, whatever its role or state.
  - Deploy through the Supabase MCP (`deploy_edge_function`). Version 4 is live.
- **Client:** in `src/lib/errors.ts`, `emailInUse` becomes "This email address is already in use."

## 5. Verification (per CLAUDE.md)

1. **Static checks:** run `pnpm typecheck` and `pnpm lint` (both clean), and paste the output.
2. **Unit tests**, colocated, 4 in total:
   - `sortHomeOrders` in `dashboard-logic.test.ts`
   - `clientInitials` in `dashboard-logic.test.ts`: the examples in Step 3, and the edge cases (spaced legal forms, quotes, emoji, lowercase, digits, no letters)
   - `formatDurationExact` in `src/lib/time.test.ts`
   - Run them with `pnpm vitest run <file>` from `apps/mobile`.
3. **Live evidence:**
   - **`scripts/verify.ts`**, run once with `pnpm dlx tsx scripts/verify.ts` and then deleted. Signed in as the demo technician with the publishable key only:
     - Every app query (orders, assignments, active order, profile, notifications, statistics) returns only the technician's own rows, compared with counts from the Supabase MCP.
     - `change-email` returns `409 email_exists` for another account's address (also in upper case with spaces), `422 same_email`, `400 invalid_input` and `403 wrong_password`, and the email stays unchanged.
   - **Database:** query through the Supabase MCP and paste the rows:
     - `select full_name, email, specializations from profiles where id = <technician>`, to prove the email did not change and to show what the profile renders.
     - `select ot.work_state, wo.order_code from order_technicians ot join work_orders wo on wo.id = ot.work_order_id where ot.technician_id = <technician> and ot.work_state in ('working', 'on_break')`, to show what the active-order button reads.
     - The unique index `order_technicians_one_running_clock` and the `profiles_specializations_valid` check, to show that one running clock and 1–3 distinct tags are enforced by the database.
   - **Edge Function:** `get_edge_function` for `change-email` matches the local file.
4. **Emulator spot check** (Android 17, 411 × 914 dp, default font and display size, signed in as the demo technician, nothing changed in the data): the navy header ends at 265.1 dp on Home, Calendar, Statistics and Profile; the legend and month picker popups keep 16 dp a side; the Calendar card and order details render as designed. The checks at other font and display sizes were not run and stay in section 6.


## 6. Known limitations

- The support email and phone are placeholders (`src/lib/support.ts`) until real ones are given.
- The Home filter resets when the app restarts.
- Android sets the duration of native screen fades. Only content and tab fades follow the timings in decision 10.
- Reanimated reads the reduce-motion setting when the app starts, so changing it needs an app restart.
- The shared header height only grows while the app runs. After a smaller font or display size is chosen, the headers keep the larger height until the next app start (extra navy space, nothing clipped). Fast Refresh in development can reset it until the tabs remount.
- On Profile, a long name ends in "…" instead of shrinking or wrapping, and 3 long specialization tags scroll sideways. This keeps the navy height fixed.
- The text of the Calendar week strip, the month picker's day grid and the client initials tile stops growing at 1.3× the normal font size.
- The Completed counter uses the Installation green `#15803D`, a named exception to design.md rule 9.3.
- "Today" on Home and Calendar, and the statistics periods, come from the phone's clock in Ljubljana time. After midnight they move to the new day at the next re-render (a tab switch, pull to refresh, or returning to the app). A phone clock that is wrong by a day shows the wrong day; saved work times still come from the server.
- The Urgent badge on an urgent card has the same fill as the card, so it reads as red icon and text without a visible pill.
- Notifications show the latest 50.
- On a device without a dialer (some tablets), tapping a contact number only shows "No app on this phone can open this."
- "Workdeck" in Android system dialogs (permission prompts from `app.config.ts`) can't be bolded.
- Merging into `main` has three text conflicts and a few follow-ups. They are listed in `Workdeck-pre-merge-checklist.docx`.

## 7. Out of scope

- Editing specializations on mobile, which only a manager does.
- Any change to the web app.
- Filtering or sorting in Calendar.
- Renaming status labels.
