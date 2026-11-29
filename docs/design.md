# Workdeck — Design System & Visual Guidelines

This document describes the visual design language for Workdeck, a field service management platform with a web app for the system administrator and managers, and an Android app for technicians. It covers brand character, colors, typography, component appearance, and visual interaction rules. It intentionally excludes page layout, screen composition, navigation placement, and spatial arrangements.

`docs/PRD.md` decides which features, roles, and states exist. This document defines only how they look.

## 1. Design philosophy and brand character

- **Product character:** Professional, dependable, efficient, and modern. The interface should feel appropriate for system administrators, managers, and field technicians coordinating operational work.
- **Visual tone:** Clean and calm, with strong hierarchy and high legibility. Use restrained decoration so work order data, urgency, and status remain easy to scan.
- **Operational clarity:** Status, urgency, and availability should be conveyed with both color and a text label or icon. Never use color as the only signal.
- **Consistency:** Reuse the same color meaning, typography, component states, and icon style throughout both apps.
- **Two platforms:** The same tokens and rules apply to the web app and the Android app. Hover states exist only on the web, and the pressed state gives the equivalent feedback on Android. Sizes in px map to density-independent units on Android: dp for sizes and sp for text.

## 2. Color system
The color values defined in this document are the canonical Workdeck design tokens. Use them consistently across all implementations. Reference images define layout and composition, while these tokens define the standardized visual styling. Do not modify token values unless explicitly instructed.

### 2.1 Brand and neutral tokens

| Token | Value | Intended use |
| --- | --- | --- |
| Brand blue | `#2563EB` | Primary actions, active controls, links, selected states |
| Brand blue hover | `#1D4ED8` | Hover and emphasized interactive states |
| Brand blue tint | `#EFF6FF` | Soft selection backgrounds and informational highlights |
| Deep navy | `#0F172A` | Brand-dark surfaces and strong contrast accents |
| Main background | `#F8FAFC` | App canvas and subtle neutral surfaces |
| Surface | `#FFFFFF` | Cards, dialogs, inputs, and raised content surfaces |
| Muted surface | `#F1F5F9` | Quiet fills, table headers, inactive controls |
| Border subtle | `#E2E8F0` | Standard separators and card outlines |
| Border strong | `#CBD5E1` | Input outlines and secondary control borders |
| Text primary | `#0F172A` | Headings and key data |
| Text secondary | `#475569` | Supporting text and labels |
| Text muted | `#94A3B8` | Placeholder text and subdued metadata |

### 2.2 Work-order status colors

Use lightly tinted fills paired with legible, darker foreground colors. Badges may use a subtle coordinating border. The meanings below follow `docs/PRD.md` section 6.2, and the rules for moving between statuses are in section 6.4 of that document.

| Status | Background | Foreground | Meaning |
| --- | --- | --- | --- |
| New | `#F1F5F9` | `#475569` | No technician is assigned |
| Waiting | `#FFFBEB` | `#D97706` | At least one assigned technician has not confirmed, or has a decline request open |
| Scheduled | `#EEF2FF` | `#4F46E5` | All assigned technicians have accepted |
| In progress | `#EFF6FF` | `#2563EB` | At least one technician has pressed Start, or a manager has entered work |
| Completed | `#ECFDF5` | `#059669` | All technicians have finished, and a signature or a no-signature reason exists |
| Cancelled | `#FFF1F2` | `#E11D48` | A manager cancelled the order before work began |

### 2.3 Priority colors

| Priority | Background | Foreground | Suggested symbol |
| --- | --- | --- | --- |
| Urgent | `#FEF2F2` | `#DC2626` | Alert triangle |
| High | `#FFF7ED` | `#EA580C` | Up arrow |
| Normal | `#F0F9FF` | `#0284C7` | Neutral indicator |
| Low | `#F8FAFC` | `#64748B` | Minus or down arrow |

Priority labels should remain explicit (for example, “Urgent” or “High”) and visually distinct from work-order status.

### 2.4 Schedule category colors

Pastel fills distinguish event types while keeping text readable. Retain category names or icons alongside color.

| Category | Background | Foreground | Example icon concept |
| --- | --- | --- | --- |
| Service | `#E0F2FE` | `#0369A1` | Snowflake or wrench |
| Installation | `#DCFCE7` | `#15803D` | Tool or installation mark |
| Breakdown | `#FEE2E2` | `#B91C1C` | Warning triangle |
| Inspection | `#F3E8FF` | `#7E22CE` | Gauge or inspection mark |
| Administration | `#F1F5F9` | `#475569` | Document |
| Break | `#FEF3C7` | `#92400E` | Coffee cup |

The first five categories can be selected on an order. Break is not an order category: it appears only on the calendar, at the actual time of a break started by a technician.

### 2.5 Technician availability colors

Availability is derived from what the technician is doing, and nobody sets it by hand.

- **On site:** `#10B981` (emerald). The technician's clock is running.
- **Available:** `#3B82F6` (blue). No clock is running and the technician is not on a break.
- **On break:** `#F59E0B` (amber). The technician has started a break.
- **Absent:** `#EF4444` (red). Not used in the MVP. Reserved for the absence management planned for a later version.

Availability dots should be accompanied by readable text where the state matters to a decision.

## 3. Typography

### 3.1 Typeface

Use **Inter** as the primary interface typeface in both apps. On the web, use system sans-serif fallbacks (`system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`). The prototypes have a geometric, modern sans-serif appearance. Prioritize clear letterforms and distinguishable numerals for order IDs such as `WO-00042`, times, and durations.

Use tabular numerals for dates, durations, counts, and other data that benefits from aligned digits (`font-variant-numeric: tabular-nums` on the web, `fontVariant: ['tabular-nums']` on Android).

### 3.2 Type scale

| Role | Size | Weight | Typical use |
| --- | --- | --- | --- |
| Display | 28–32 px | 700 | Prominent welcome or authentication headline |
| Page heading | 24 px | 700 | Main screen title |
| Section heading | 18 px | 600 | Card or content section title |
| Subsection heading | 15–16 px | 600 | Form group or smaller content title |
| Body | 14 px | 400–500 | Standard interface text and data |
| Metadata | 12 px | 400–500 | Secondary labels, helper text, timestamps |
| Compact label | 11 px | 600 | Dense metadata or table labels; use sparingly |

Use approximately `1.25–1.35` line-height for headings and `1.45–1.55` for body copy. Avoid relying on tiny text for essential information.

## 4. Surfaces, borders, and depth

### 4.1 Corner treatment

- Small controls, checkboxes, and compact tags: `4–6 px`
- Inputs and buttons: `8 px`
- Cards and structured content surfaces: `10–12 px`
- Dialogs: `14–16 px`
- Avatars and circular indicators: fully rounded

Keep corner radii consistent among components of the same type.

### 4.2 Borders and shadows

Use subtle borders as the primary way to define white surfaces against the light-gray canvas. Shadows should be soft and restrained, adding depth only where a surface is elevated or interactive.

- Standard outline: `1px solid #E2E8F0`
- Stronger control outline: `1px solid #CBD5E1`
- Resting surface shadow: `0 1px 3px rgba(15, 23, 42, 0.05)`
- Hover elevation: `0 4px 10px rgba(15, 23, 42, 0.07)`
- Overlay/dialog shadow: `0 20px 35px rgba(15, 23, 42, 0.14)`

## 5. Component appearance

### 5.1 Buttons

- **Primary:** Solid brand blue, white semibold label, rounded corners, and a clear focus ring. Use for the main action in a component context.
- **Secondary:** White or neutral surface, subtle gray border, dark slate label. Hover with a light neutral fill.
- **Tertiary / ghost:** Transparent at rest, slate label, subtle neutral hover fill.
- **Destructive:** Red treatment reserved for irreversible or destructive actions, with explicit wording, such as cancelling an order, deactivating an account, or deleting a company. The action that deletes a company stays disabled until the typed company name matches.
- **Icon-only:** Use a consistent icon size and visible hover/focus states; provide an accessible name.

Interactive states should be immediately recognizable: hover changes surface or border, pressed states darken slightly, and keyboard focus uses a visible blue outline. Disabled controls should remain legible while clearly appearing inactive.

### 5.2 Badges and tags

- Status badges use the semantic status palette, compact padding, and medium-to-semibold text.
- Priority badges use distinct priority colors and, where useful, a recognizable alert icon.
- Neutral tags use slate fills and secondary text rather than competing with status colors.
- Keep labels short and do not use badges as a substitute for explanatory text.

### 5.3 Form controls

- Text fields and selects use a white surface, subtle border, dark entered text, and muted placeholder text.
- Standard control height should feel comfortable for repeated desktop use on the web and for touch use on Android; use consistent heights within the same form.
- Focus uses a blue border plus a soft outer ring. Error states use red border and a concise text explanation, not color alone.
- Leading and trailing icons are secondary to the field value and use a muted slate color.
- Checkboxes and radio controls have a clear checked state, a visible focus state, and adequately sized click targets. Touch targets on Android are at least 48 dp.

### 5.4 Tables and data rows

- Table labels are visually quieter than row data, with clear contrast and consistent capitalization.
- Use subtle dividers and restrained hover fills to support scanning without heavy grid lines.
- Emphasize work-order IDs, client names, and important values with weight or brand color only where they are interactive.
- Use tabular numerals for dates, counts, times, and durations.

### 5.5 KPI and metric treatments

- Metric values use bold, tabular numerals and should be more prominent than their labels.
- Supporting labels use secondary text colors.
- Small charts use subdued tints, with a single accent color to identify the highlighted/current value.
- Workload shows scheduled hours and the number of orders as plain values. Do not show a percentage score or anything that reads as one, such as a capacity bar.

### 5.6 Progress and checklist controls

- Progress indicators use brand blue for completion and neutral gray for the remainder.
- Checklist rows use a clear checked icon, readable label, and enough contrast in both checked and unchecked states.
- The checklist is advisory, so unticked items never use error or warning styling.
- Where a prototype uses a multi-step form, step indicators distinguish current, completed, and upcoming steps through more than color alone, such as numbers or checkmarks.

### 5.7 Technician states on an order

Each assigned technician has a confirmation state and a work state (`docs/PRD.md` section 6.3). Show them as separate badges, distinct from the order status. They reuse the status colors in section 2.2 and add no new values. Because the colors are shared, these badges always carry their text label.

| Group | State | Uses the colors of |
| --- | --- | --- |
| Confirmation | Pending | Waiting |
| Confirmation | Accepted | Completed |
| Confirmation | Decline requested | Cancelled |
| Work | Not started | New |
| Work | Working | In progress |
| Work | On break | Waiting |
| Work | Finished | Completed |

### 5.8 Work order details

- **Contact number:** Plain text in a standard text color, before and after accepting. Do not style it as a button or link, and do not add a call icon.
- **Times entered by a manager:** Mark them with a visible text label, such as “Entered by manager”, using a neutral tag.
- **Overlap warning:** Use the Waiting colors with an alert icon and text naming the conflicting orders. It is not an error, so the action to continue stays enabled.
- **Locked orders:** Content on a `Completed` or `Cancelled` order stays fully legible. Use a read-only appearance rather than placeholder colors.
- **Calendar entries:** Entries can look clickable on the web. Cards in the unassigned list show a drag handle, and blocks that can still be changed show a resize edge on their right side. Locked blocks (`In progress`, `Completed`) show neither.
- **Map:** Keep the map attribution visible and legible.
- **No connection:** On Android, use an icon with plain-language text saying that an internet connection is required.

## 6. Iconography and imagery

### 6.1 Icons

Use a consistent outline icon family such as **Lucide**. Keep stroke width and optical scale consistent.

- Compact metadata icons: approximately 14–16 px
- Standard controls and actions: approximately 16–18 px
- Prominent feature or metric icons: approximately 20–24 px

Icons should clarify meaning, not decorate every label. Use slate for neutral icons and semantic colors only when the icon communicates a status or category.

### 6.2 Avatars and photography

- Avatars show the person's initials on a neutral slate fill, because profile photos are not in scope.
- Use a thin light border when avatars sit against varying surfaces.
- Availability indicators may be attached to avatars, but the state should also have an accessible text label.
- Order photos use a consistent crop and corner radius. Show the count for the whole order, for example `2 of 3`, because the limit is shared by all technicians on the order. At the limit, the add control is disabled and a short text explains why.
- The client signature sits on a white surface with the signer's name in readable text, and it is not included in the photo count. When there is no signature, show the no-signature reason as text.
- Brand photography, where used, should feel authentic to field service, engineering, equipment, or outdoor work. Keep imagery purposeful and avoid generic decorative stock imagery.
- Text over photography requires a sufficiently dark overlay or another high-contrast treatment.

## 7. Motion and feedback

- Use quick, subtle transitions, generally `150–200 ms`.
- Favor ease-out motion for hover, focus, and surface changes.
- Prefer color, border, and shadow transitions over scaling or dramatic movement.
- Dialogs may use a brief fade and very slight scale transition.
- Respect reduced-motion preferences. Motion must not be the only way to communicate a state change.
- Interactive controls should provide prompt feedback after activation, including visible loading, success, or error states where appropriate.

## 8. Accessibility and localization

- Maintain readable contrast for text and controls; check status colors against their backgrounds rather than assuming the palette is accessible.
- Pair semantic colors with labels, icons, or patterns when needed.
- Ensure keyboard focus is visible and component states are not conveyed by hover alone.
- Use clear, plain-language labels and helper/error messages.
- All user-facing text is in English.
- Entered text such as client names and addresses can contain diacritics (for example, č, ć, š, ž, đ), so both apps load Inter with its Latin Extended glyphs. Long values must not clip or rely on fixed text widths.
- Show dates and times in the `Europe/Ljubljana` time zone, and start weeks on Monday. Times use the 24-hour format, for example `09:30`, and durations use hours and minutes, for example `2 h 30 min`.

## 9. Consistency rules

1. Reserve bright blue for primary actions, links, and active states.
2. Use navy and slate for brand structure, typography, and neutral controls.
3. Keep status, priority, service category, and technician availability as distinct semantic systems.
4. Use tints for large status surfaces and stronger foreground colors for text and small indicators.
5. Keep shadows, radii, icon strokes, and control states consistent across the product.
6. Do not add layout instructions or prescribe the placement or arrangement of components in this document.
7. The AI agent must use the existing shared component library (shadcn/ui on the web, React Native Reusables on Android) and automatically import appropriate components whenever available. It must not recreate existing components or introduce duplicate implementations solely to match a reference image.
