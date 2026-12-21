[STATUS: DONE]

# 006 — Profile tab (mobile)

## Context

The journey: the technician signs in (001), lands on Home (002), and taps the **Profile** tab. Before this task, `app/(main)/(tabs)/profile.tsx` was a stub: initials, name, and a Sign out button. This task turns it into the real Profile tab for **PRD TEC-14 / AC-20**: the technician sees who they are signed in as, changes their password, changes their email (current password required), and signs out.

The reference screenshot (Slovenian) sets the layout. It shows a navy header with the avatar, name, role badge, and ID, a list of menu cards, and a Sign out button. The app is English. Several screenshot elements aren't in the PRD and are excluded, as agreed in the 15-question interview (decisions table below).

## Decisions from the interview (2026-11-12)

| # | Topic | Decision |
|---|---|---|
| Q1 | Assigned vehicle, Tools and equipment rows | Omitted (not in PRD, no data) |
| Q2 | Sync settings / Offline mode row | Omitted (PRD §3: offline mode out of scope) |
| Q3 | Help and support row | Omitted (not in PRD) |
| Q4 | Notifications row | Omitted (the header bell already opens `/notifications`) |
| Q5 | Badge under the name | One neutral badge with the role label: **"Technician"** |
| Q6 | Details under the name (replaces "ID: TECH-04") | **Email**, **company name**, **phone** (phone only when set). Since 008 F13 they are behind an (i) button, in a "My details" popup |
| Q7 | Header | Reuse `BrandBar` unchanged: no tagline, bell with unread dot |
| Q8 | Where the TEC-14 actions live | Menu rows **Change password** and **Change email**, each opening a full stack screen |
| Q9 | `change-email` Edge Function | **Built and deployed in this task** (approved exception to the /mobile-only rule) |
| Q10 | Password change fields | **Current + new + confirm** |
| Q11 | After a password change | Stay signed in. Short success message, back to Profile |
| Q12 | After an email change | Stay signed in. Short success message, back to Profile, which shows the new email |
| Q13 | Sign out | **Neutral outline** button "Sign out", then a confirm dialog. Since 008 F14 the button is red (destructive) |
| Q14 | Files outside `apps/mobile` | Only **`supabase/functions/change-email/index.ts`**, self-contained, with no `_shared` imports |
| Q15 | Live verification | **No live account changes.** No `scripts/verify.ts`. Password and email changes are not run against live accounts |

## Scope

### Included

1. **Profile tab** (`/profile`), replacing the stub:
   - A navy header with `BrandBar` (logo, "Workdeck", bell with unread dot that opens `/notifications`).
   - An identity block: initials avatar (Design.md §6.2, no photo), full name, a "Technician" badge, and the email, company name, and phone lines. The phone line is hidden when `profiles.phone` is null.
   - A light content sheet with two menu cards (icon, label, chevron): **Change password** and **Change email**. Since 008 F9 there is a third, **Help & support**.
   - Since 008 (F12, F13, F15, F16, F33) the navy area shows the heading "My profile", a 72 dp avatar with the role badge under it, the name and up to 3 specialization tags beside it, and an (i) button that opens a "My details" popup. The email, company and phone lines are in that popup, not on the screen.
   - A **Sign out** button (neutral outline, LogOut icon; red since 008 F14) that opens an AlertDialog: "Sign out of Workdeck?" with **Cancel** and **Sign out**.
2. **Change password screen** (`/account/change-password`): Current password, New password ("At least 8 characters."), and Confirm new password, then **Save password**.
3. **Change email screen** (`/account/change-email`): shows the current email, then New email and Current password fields, then **Save email**.
4. **`change-email` Edge Function**, per `docs/DB.md` §9. It is role-agnostic, so the web app can reuse it for AC-20.
5. English error and success copy in `src/lib/errors.ts`, and the role label in `src/lib/labels.ts`.

### Excluded

- All screenshot rows the interview dropped: vehicle, tools, notifications, sync/offline, help.
- Profile photo or upload (Design.md §6.2), job title, technician ID or code, tagline.
- Editing name, phone, company, or specializations. The PRD gives technicians no such right.
- Push-token unregistration on sign-out. Push isn't built yet (no `expo-notifications`), so it belongs to the push task.
- Notification list (TEC-16), which was a later task (done in 007).
- Any migration or table change, and any edit to `docs/*`, `apps/web`, or other Edge Functions.
- The first-login screen `app/change-password.tsx` and the deployed `change-password` function stay untouched.

## Acceptance criteria

1. Tapping the Profile tab shows the navy header with BrandBar, the initials avatar, the full name, a "Technician" badge, and the email, company name, and phone (when set) from the database. Long values wrap and are never clipped. (Since 008 F13 the email, company and phone are in the "My details" popup, and a long name ends in "…".)
2. The unread dot on the bell matches Home, and tapping the bell opens `/notifications`.
3. While profile details load, their lines show a skeleton. If loading fails, an inline error with **Retry** is shown, and name and badge still show from the auth profile.
4. **Change password**: an empty or invalid field shows an inline field error. A new password under 8 or over 72 characters, a mismatched confirmation, or a new password equal to the current one is rejected before any request.
5. A wrong current password shows "Your current password is incorrect." and the password is not changed.
6. A successful change shows "Password changed." and returns to Profile with the technician still signed in. The next sign-in works only with the new password.
7. **Change email**: an invalid email, the same email as now, or a missing current password is rejected inline. A wrong current password shows "Your current password is incorrect." An email used by another account shows "This email address is already in use." (the wording changed in 008 F18)
8. A successful change shows "Email changed.", returns to Profile showing the new email, keeps the technician signed in, and the next sign-in works with the new email (AC-20). `profiles.email` is updated by the existing Auth trigger.
9. Both save buttons show a spinner and "Saving…", ignore double taps, and show the network message when offline.
10. **Sign out** opens a confirm dialog. Cancel closes it. Confirming signs out, clears cached data, and lands on Sign-in.
11. All text is English, colours and tokens come from Design.md, components come from React Native Reusables, and touch targets are at least 48 dp.
12. `pnpm typecheck` and `pnpm lint` pass clean.

## Architecture and design decisions

- **Routes.** The tab stays at `app/(main)/(tabs)/profile.tsx`. New stack screens go in `app/(main)/account/change-password.tsx` and `app/(main)/account/change-email.tsx`, registered in `app/(main)/_layout.tsx`. The `account/` folder avoids clashing with `/profile` (the tab) and `/change-password` (first login).
- **Data.**
  - Name and role come from the existing auth profile (`useAuth().profile`), so they render instantly.
  - The rest comes from a new `useMyProfileDetails()` hook (TanStack Query, key `['my-profile', userId]`) that selects `email, phone, companies(name)` from `profiles` for the caller. RLS already allows this: own profile row and own company.
  - `profiles.phone` exists in the live DB and generated types. It was not documented in `docs/DB.md` when this task was written, and it is now (`docs/db.md`, the `profiles_phone_format` check).
- **Change email** calls `supabase.functions.invoke('change-email', { body: { email, current_password } })`, following the existing `change-password-request.ts` pattern with `FunctionsHttpError` → `{ code }` → `errors.ts`.
- **Change password** uses `supabase.auth.updateUser({ password, current_password })`, per `docs/DB.md` §9.
  - Supabase checks `current_password` only when the project Auth setting "Require current password when changing password" is on (Supabase docs, checked 2026-11-12). Turning that setting on may break the first-login `change-password` function, which sends no current password. That is unverified.
  - So the app **first checks the current password itself**: a sign-in on a separate, non-persisting Supabase client (`persistSession: false`, `autoRefreshToken: false`, its own `storageKey`). It then revokes that check session (`signOut({ scope: 'local' })`) and calls `updateUser`.
  - This is a guard in the app, not a server rule (see Known limitations). Passing `current_password` means the server also enforces it as soon as that setting is turned on.
- **`change-email` Edge Function** is a single file, `supabase/functions/change-email/index.ts`, built with `withSupabase({ auth: 'user' })` per Tech.md §6.2, with `verify_jwt = true`. It runs these steps:
  1. Accept `POST` only.
  2. Validate the body with Zod: email trimmed, lowercased, valid, at most 254 characters; `current_password` 1 to 72 characters.
  3. Read the caller's profile with the admin client. If it is missing, deactivated, or has `must_change_password`, return `not_authorized`.
  4. Read the auth email with `admin.getUserById`. If the new email is the same, return `same_email`.
  5. Verify the current password with a sessionless `signInWithPassword` using the publishable key. `invalid_credentials` returns `wrong_password`, and a rate-limit error returns `rate_limited`. Then revoke that session with `admin.signOut(token, 'local')`.
  6. Call `admin.updateUserById(id, { email, email_confirm: true })`. `email_exists` returns `email_exists`, and a validation error returns `invalid_input`. Since 008 F18, a `profiles` lookup for the new address on another account runs before this call, and also after it fails without a known code, so a taken address returns `email_exists` (409) instead of 500 `unexpected`.
  7. Return `{ email }`. The existing `on_auth_user_synced` trigger updates `profiles.email`.

  Failures return `{ code }` with these HTTP statuses: 400 for `invalid_input`; 403 for `wrong_password` and `not_authorized`; 405 for `method_not_allowed`; 409 for `email_exists`; 422 for `same_email`; 429 for `rate_limited`; 500 for `unexpected`. The request body is never logged.
- **Success feedback.** `ToastAndroid` is part of React Native and the app is Android-only, so no new library is needed. The screen then calls `router.back()`. After an email change, the screen invalidates `['my-profile', userId]` first.
- **Styling (Design.md).**
  - Header: navy (`bg-navy`), the same header pattern as `StatisticsHeader`, with a light status bar while focused, like Home.
  - Avatar: about 80 dp, initials on a slate fill with a thin light border (72 dp since 008 F33).
  - Role badge: a neutral tag (RNR `Badge` `variant="secondary"`). Not brand blue, because Design.md §9.1 reserves bright blue for actions.
  - Detail lines: 14–16 px Lucide icons (Mail, Building2, Phone) with `text-white/70` and tabular numerals for the phone. Since 008 F13 these lines are in the "My details" popup.
  - Menu cards: white surface, `border-border`, 12 px radius, 24 px slate icon, 16 px semibold label, chevron.
  - Sign out: RNR `Button variant="outline"`, `h-12` (`variant="destructive"` since 008 F14).
  - Forms reuse `IconInput` (Lock and Mail icons, password toggle), `FieldError`, `Alert` (destructive) for form-level errors, and the keyboard and scroll handling from `AuthScaffold` (KeyboardAvoidingView plus ScrollView with `keyboardShouldPersistTaps="handled"`). Screens have a back arrow (ghost icon button, 48 dp), as in `notifications.tsx`.
- **No new dependencies, tables, or migrations.**

## Reused code

| What | Where |
|---|---|
| `BrandBar` (logo + bell) | `apps/mobile/src/components/brand-bar.tsx` |
| Navy header pattern | `apps/mobile/src/features/statistics/statistics-header.tsx` |
| `useUnreadNotifications` | `apps/mobile/src/features/orders/queries.ts` |
| `useAuth` (`profile`, `signOut`), `profileQueryKey` | `apps/mobile/src/features/auth/auth-provider.tsx` |
| `initials()` | `apps/mobile/src/features/dashboard/dashboard-logic.ts` |
| `IconInput`, `FieldError` | `apps/mobile/src/features/auth/icon-input.tsx`, `field-error.tsx` |
| Form pattern (RHF + Zod, double-tap guard, spinner) | `apps/mobile/app/change-password.tsx` |
| Function invoke + error-code mapping pattern | `apps/mobile/src/features/auth/change-password-request.ts` |
| `zodResolver` | `apps/mobile/src/lib/forms.ts` |
| RNR `Avatar`, `Badge`, `Button`, `AlertDialog`, `Alert`, `Skeleton`, `Icon`, `Text` | `apps/mobile/src/components/ui/` |
| Error-state pattern with Retry | `apps/mobile/src/features/dashboard/dashboard-states.tsx` (`OrdersError`) |
| `colors` (hex values for non-className props) | `apps/mobile/src/lib/colors.ts` |

## Prerequisites

1. 001 (sign-in) and 002 (Home, BrandBar) are in place. They are.
2. Supabase Auth **"Secure password change" stays disabled** (DB.md §10). Otherwise `updateUser` demands an email nonce for sessions older than 24 h. This is a manual check in the dashboard, because the MCP can't read Auth settings.
3. A development build on a device or emulator (`npx expo run:android`).

## Implementation steps

1. **Edge Function.** Write `supabase/functions/change-email/index.ts` as specified above. Deploy it with the Supabase MCP `deploy_edge_function` (`verify_jwt: true`). Confirm with `list_edge_functions` and `get_edge_function`.
2. **Copy and labels.**
   - In `src/lib/errors.ts`, add these messages: `currentPasswordRequired`, `wrongPassword`, `sameAsCurrentPassword`, `newEmailRequired`, `sameEmail`, `emailInUse`, `profileLoadFailed`.
   - Also add `ownPasswordErrorMessage(error)`, which maps Auth `same_password`, `weak_password`, `current_password_mismatch`/`required`, and network errors.
   - Also add `changeEmailErrorMessage(code, networkFailure)`.
   - In `src/lib/labels.ts`, add `roleLabels: Record<Enums['app_role'], string>`.
3. **Supabase constants.** Export the URL and publishable key from `src/lib/supabase.ts`, so the check client reuses them.
4. **Profile feature** in `src/features/profile/`:
   - `queries.ts`: `useMyProfileDetails()`.
   - `schemas.ts`: `ownPasswordSchema` (current, new, confirm; new ≠ current; confirm matches) and `changeEmailSchema(currentEmail)` (valid email ≠ current; current password required).
   - `requests.ts`: `changeOwnPassword({ email, currentPassword, newPassword })` (check client sign-in, revoke, `updateUser`) and `requestEmailChange({ email, currentPassword })`. Both return an error message or null.
   - `profile-header.tsx`, `profile-menu-item.tsx`, `sign-out-button.tsx` (Button + AlertDialog).
5. **Screens.**
   - Rewrite `app/(main)/(tabs)/profile.tsx`.
   - Add `app/(main)/account/change-password.tsx` and `app/(main)/account/change-email.tsx`.
   - Register both in `app/(main)/_layout.tsx`.
6. **Static checks.** Run `pnpm typecheck` and `pnpm lint`, and fix until both pass clean.
7. **Report** in the CLAUDE.md order.

## Verification

1. **Static.** Run `pnpm typecheck` and `pnpm lint` and paste the real output.
2. **Live evidence, non-mutating only (Q15).**
   - Supabase MCP `list_edge_functions` shows `change-email` ACTIVE with `verify_jwt: true`. Paste the row.
   - An unauthenticated `POST` to `/functions/v1/change-email` returns 401. Paste the output. No account is touched.
   - A read-only SQL query of `full_name, email, phone, companies.name` for a technician shows the data the header renders. Paste the rows.
   - No `scripts/verify.ts` is created.

## Known limitations (to repeat in the final report)

- The current-password check for **password** changes runs in the app. The server enforces it only once the Supabase setting "Require current password when changing password" is enabled. Enabling it needs a check that the first-login `change-password` function still works.
- `docs/db.md` was not updated by this task (outside /mobile). It now documents `change-email` (including `email_exists`) and the `profiles.phone` column. Still missing there: the other `change-email` error codes (`wrong_password`, `same_email`, `rate_limited`) and the decision to check the current password in the app.
- The Edge Function's source is in Git. The other functions and `_shared/` are in Git now too, but `change-email` stays self-contained and deliberately duplicates a few helpers.
- Changing the email doesn't refresh the JWT's email claim until the next token refresh. The app reads the email from `profiles`, so nothing visible depends on it.