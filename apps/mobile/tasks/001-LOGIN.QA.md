[STATUS: TODO]

# 001 — Login (technician sign-in)

**Journey:** Technician opens the app → signs in → lands on the main screen. The main screen is a later task, so this task ends on a placeholder.

**Sources:** PRD §4, §5, TEC-15, AC-2, AC-3, AC-15, AC-19 · Tech.md §2.3, §5.3, §8.1–8.3 · DB.md §1.3, §4.4, §9 · Design.md §2.1, §3, §4.1, §5.1, §5.3, §5.8, §7, §8
**Reference picture:** `C:\Users\amilt\Pictures\Screenshots\Screenshot 2026-11-09 150902.png` (Slovenian mock-up; layout reference only)
**Boundary:** only files under `apps/mobile/` change. Root `pnpm-lock.yaml` changes as an unavoidable side effect of installing packages.

## 0. Decisions from planning (2026-11-09)

| # | Topic | Decision |
| --- | --- | --- |
| D-1 | Copy | All copy in English, translated from the picture (section 3) |
| D-2 | Face ID | Left out. Not in the PRD or Tech.md |
| D-3 | Remember me | Removed. The session is always persisted (Tech.md §8.2) |
| D-4 | Forgot password | Opens an explanation dialog: the manager resets passwords (PRD §5) |
| D-5 | Temporary password | The change-password screen is part of this task (PRD §5, AC-3) |
| D-6 | Logo and imagery | Logo mark (traced SVG, `assets/images/logo.svg` + `src/components/logo.tsx`) beside the "Workdeck" wordmark, used on all screens, the app icon and the splash. No mountain illustration. Changed 2026-11-10 (was: wordmark text only) |
| D-7 | After sign-in | Placeholder screen with the full name and Sign out |
| D-8 | Offline | Full-screen offline message in this task (TEC-15, AC-15) |
| D-9 | UI setup | NativeWind, RNR, tokens, and Inter are Phase 1 of this task |
| D-10 | Test technician | Technician QA waits for the web manager task (P-1). Manager checks run now |

## 1. Included behavior

1. **Sign-in screen** (from the picture, in English): the Workdeck logo mark beside the "Workdeck" wordmark, tagline, heading, subtitle, an Email field with a Mail icon, a Password field with a Lock icon and a show/hide toggle, a "Forgot password?" link, a primary "Sign in →" button, and a footer line.
2. **Client validation** before any network call: email required and valid, password required. Email is trimmed and lowercased before sending.
3. **Sign in** with `supabase.auth.signInWithPassword`. The button shows a loading state and ignores repeated taps. Errors appear as text with an icon, not color alone.
4. **Forgot password?** opens a dialog explaining that the manager resets the password. It makes no network call.
5. **Session gate** in the root layout, using the caller's `profiles` row (RLS lets a user read their own row even with a temporary password). Checks run in this order:
   - no session → Sign-in
   - no profile / `deactivated_at` set / role is not `technician` → sign out, back to Sign-in with a message
   - `must_change_password` → Change-password screen
   - otherwise → main placeholder
6. **Change-password screen** (PRD §5, AC-3): New password + Confirm, 8–72 characters, with show/hide toggles. It calls the `change-password` Edge Function, then refetches the profile, and the gate moves on to the main placeholder. Includes a "Sign out" escape.
7. **Persistent encrypted session** (Tech.md §8.2): `LargeSecureStore`, `persistSession: true`, `autoRefreshToken: true`, `detectSessionInUrl: false`, and an AppState listener that calls `startAutoRefresh` / `stopAutoRefresh`. Reopening the app skips sign-in.
8. **Main placeholder** with "Signed in as {full_name}" and a Sign out button.
9. **Offline screen** (TEC-15, AC-15, Design.md §5.8): a full-screen icon and message whenever NetInfo reports offline, covering every screen including Sign-in. It disappears on reconnect without a restart.
10. **Phase 1 setup:** NativeWind, design tokens, RNR, the Inter font, light mode, TanStack Query, NetInfo, and removal of the connection-test screen.

## 2. Excluded behavior

- Face ID / biometric sign-in
- "Remember me"
- Mountain illustration
- Self-service password reset, or any email
- Real main-screen content and navigation
- Push token register/unregister (push task)
- Email/password change in profile settings (TEC-14)
- FormatJS/date polyfills (no dates yet)
- Dark mode
- Status/priority/category/availability tokens (added when first used)
- Any web, backend, migration, Edge Function, or `docs/` change
- iOS

## 3. Copy (all user-facing text)

| Where | Text |
| --- | --- |
| Wordmark / tagline | "Workdeck" / "On site. Always moving forward." |
| Heading / subtitle | "Sign in to Workdeck" / "Mobile app for service technicians" |
| Placeholders | "Email", "Password" (each input also has an `accessibilityLabel`) |
| Toggle a11y | "Show password" / "Hide password" |
| Link | "Forgot password?" |
| Button | "Sign in" + arrow icon; loading: "Signing in…" |
| Footer | "Reliable solutions for efficient technicians." |
| Forgot dialog | Title "Forgot your password?" · Body "Ask your manager to set a new temporary password for you." · Action "OK" |
| Change password | Heading "Set a new password" · Body "You signed in with a temporary password. Choose a new password to continue." · Fields "New password", "Confirm new password" · Helper "At least 8 characters." · Button "Save password" / "Saving…" · Ghost "Sign out" |
| Main placeholder | Heading "You're signed in" · "Signed in as {full_name}" · Button "Sign out" |
| Offline | Heading "No internet connection" · Body "Workdeck needs an internet connection. Connect to Wi-Fi or mobile data to continue." |
| Profile load failure | "We couldn't load your account." + "Try again" |

Error messages live in `src/lib/errors.ts` (Tech.md §5.3):

| Trigger | Message |
| --- | --- |
| Email empty / invalid | "Enter your email." / "Enter a valid email address." |
| Password empty | "Enter your password." |
| Auth `invalid_credentials` | "Incorrect email or password." |
| Auth `user_banned` or profile `deactivated_at` | "This account has been deactivated. Contact your manager." |
| Role ≠ technician | "This app is for technicians. Managers and administrators use the Workdeck web app." |
| No profile row | "This account isn't set up yet. Contact your manager." |
| Auth `over_request_rate_limit` | "Too many attempts. Wait a moment and try again." |
| Network failure | "No internet connection. Connect and try again." |
| Anything else | "Something went wrong. Try again." |
| New password empty / <8 / >72 | "Enter a new password." / "Use at least 8 characters." / "Use 72 characters or fewer." |
| Confirm mismatch | "Passwords don't match." |
| Edge `same_password` | "Choose a password that's different from your temporary password." |
| Edge `weak_password` | "Choose a stronger password." |
| Edge `invalid_input` | "Use between 8 and 72 characters." |
| Edge `not_authorized` | "Your password can't be changed right now. Sign in again." |

## 4. Acceptance criteria

1. With no session, the app opens on Sign-in. The layout follows the picture without Face ID, Remember me, or the illustration, and with the Workdeck logo mark beside the wordmark. All text is English, and colors, type, and radii come from Design.md tokens (AC-19).
2. Submitting with empty or invalid fields shows field errors (red border plus text) and sends no request.
3. A wrong password shows "Incorrect email or password." and keeps the entered values.
4. While signing in, the button is disabled with a spinner and "Signing in…". A double tap sends one request.
5. The eye toggle shows and hides the password. "Forgot password?" opens the dialog, and OK closes it.
6. An active **manager** signs in → the app signs them out at once, stays on Sign-in, and shows the "This app is for technicians…" message (AC-2).
7. A **deactivated** account → "This account has been deactivated. Contact your manager." (PRD §5).
8. A technician with a **temporary password** → Change-password screen. Back and relaunch do not bypass it (AC-3).
9. On Change-password: <8 characters, >72 characters, a mismatch, and reuse of the temporary password each show their message. A valid password → main placeholder, and the database row shows `must_change_password = false`.
10. A technician with a permanent password → main placeholder showing their full name. This is the end of the journey.
11. Kill the app and reopen it → lands directly on the main placeholder (persisted session). Sign out → Sign-in, and reopening stays on Sign-in.
12. Airplane mode on any screen → full-screen offline message. Turning it off → the message disappears and the previous screen returns (TEC-15, AC-15).
13. Typing `čćšžđ` into a field renders in Inter (Tech.md §15.2 open check).
14. The keyboard never hides the focused field or the Sign-in button. Email "Next" moves to Password, and Password "Done" submits.
15. `pnpm typecheck` and `pnpm lint` pass clean.

## 5. Architecture and design decisions

- **Routing (Tech.md §8.1):** Expo Router `Stack.Protected` groups in `app/_layout.tsx`: `(auth)/sign-in`, a root-level `change-password` (it needs a session, so it is not in `(auth)`), and `(main)/index`. The gate state comes from a pure function `resolveGate(session, profile)` in `src/features/auth/gate.ts`. Role and deactivation checks run **before** the temporary-password check, so a manager never sees the mobile change-password screen.
- **Permissions come from `profiles`, not JWT claims** (DB.md §1.3). Profile select: `id, role, full_name, must_change_password, deactivated_at`.
- **Auth state:** `src/features/auth/auth-provider.tsx` restores the session with `getSession()` (local, no network), subscribes to `onAuthStateChange` (no awaited Supabase calls inside the callback), reads the profile with TanStack Query, and exposes `signOut(reason?)`, which clears the query cache.
- **Password change uses the deployed `change-password` Edge Function** through `supabase.functions.invoke`. Request: `POST {password}`, 8–72 characters. It works only while `must_change_password` is true, needs no current password, keeps the current session, and returns stable `{code}` errors. DB.md §9 still describes `updateUser({password, current_password})`. That doc mismatch is noted, not fixed (outside /mobile).
- **Server state (Tech.md §8.3):** a TanStack Query `QueryClient` with `onlineManager` wired to NetInfo and `focusManager` wired to AppState, in `src/lib/query-client.ts`.
- **Offline detection:** `isConnected === false || isInternetReachable === false` from `useNetInfo()`. The overlay renders above the Stack in the root layout.
- **Forms:** React Hook Form with Zod schemas in `src/features/auth/schemas.ts`. `@hookform/resolvers` is **not** in Tech.md, so a ~10-line local resolver goes in `src/lib/forms.ts`.
- **Styling:** NativeWind 4.2.7 + Tailwind 3 + RNR (Design.md §9.7). `global.css` `:root` tokens mirror `apps/web/src/app/globals.css` exactly (Design.md §2.1, destructive `#DC2626`, radius 8 px). They are written in the HSL-channel format RNR's Tailwind config expects, with the source hex in a comment. Light mode only (`userInterfaceStyle: 'light'`), because Design.md defines light tokens only. Input placeholders use Text muted `#94A3B8` (Design.md §5.3).
- **Type and touch:** Inter is embedded through the `expo-font` config plugin as one Android family with weights 400/500/600/700, so `font-medium`, `font-semibold`, and `font-bold` select real faces. Fallback: runtime `useFonts` with per-weight family classes. Logo mark (56 wide on auth screens) + wordmark: Display 32/700, Deep navy. Heading: 24/700. Body: 14. Tagline and footer: 12, secondary or muted. Buttons and inputs are at least 48 dp (Design.md §5.3).
- **Composition, not new primitives:** the icon-and-toggle field is a thin wrapper around the RNR `Input` (`src/features/auth/icon-input.tsx`). RNR components used: `text`, `button`, `input`, `alert`, `alert-dialog`, `icon`.

## 6. Prerequisites

| # | Item | Owner | Blocks |
| --- | --- | --- | --- |
| P-1 | Technician accounts: the web manager task extends `create-account` / `account_assert_can_create` / `account_create_profile` to the technician role. Needed: one fresh technician (temporary password) and the full name of each. | Esad (web) | Criteria 8–11 live evidence and QA |
| P-2 | Credentials for QA: one active manager and the deactivated manager (the DB on 2026-11-09 has 4 managers, 1 deactivated). | Amil | Criteria 6–7 |
| P-3 | Root dev tools `tsx` and `vitest` (Tech.md §5.2) are **not installed**. Installing them changes the root `package.json`, which is outside /mobile, so run `pnpm add -Dw tsx@4 vitest@5`. | Amil | Unit tests and the verify script |
| P-4 | Android dev build environment (already used for `npx expo run:android`). | — | All manual QA |

## 7. Implementation steps

**Phase 1 — Setup**

1. `npx expo install @react-native-community/netinfo`, then `pnpm --filter mobile add @tanstack/react-query@^5`.
2. NativeWind: add `tailwind.config.js` (nativewind preset; content `app/**`, `src/**`; colors as `hsl(var(--x) / <alpha-value>)`; radius; `fontFamily.sans: ['Inter']`), `global.css`, `babel.config.js` (`jsxImportSource: 'nativewind'` + `nativewind/babel`), `metro.config.js` (`withNativeWind`, input `./global.css`), and `nativewind-env.d.ts`.
3. RNR: add `components.json` (aliases `@/components`, `@/components/ui`, `@/lib/utils`) and `src/lib/utils.ts` (`cn`). Run `npx @react-native-reusables/cli@0.7 add text button input alert alert-dialog icon`, then its `doctor`. Add `PortalHost` to the root layout.
4. `app.config.ts`: `userInterfaceStyle: 'light'`, and the `expo-font` plugin with the Inter family (paths via `require.resolve('@expo-google-fonts/inter/…')`).
5. Delete `app/index.tsx`, and remove `checkConnection` / `supabaseUrl` from `src/lib/supabase.ts`.
6. Run `npx expo-doctor` and `npx expo run:android` (a native rebuild for NetInfo and the fonts). **If NativeWind or RNR fails on SDK 58** (Tech.md §15.2), stop and report, because moving to SDK 57 needs a decision.

**Phase 2 — Session and data**

7. Add `src/lib/large-secure-store.ts` (AES key in SecureStore, ciphertext in AsyncStorage), and reconfigure `src/lib/supabase.ts` per Tech.md §8.2, plus the AppState auto-refresh listener.
8. Add `src/lib/query-client.ts` (`QueryClient`, `onlineManager` ↔ NetInfo, `focusManager` ↔ AppState).
9. Add `src/features/auth/gate.ts` (pure `resolveGate`) and `src/features/auth/auth-provider.tsx`.
10. Add `src/lib/errors.ts` (section 3 messages), `src/lib/forms.ts` (Zod resolver), and `src/features/auth/schemas.ts`.

**Phase 3 — Screens**

11. `app/_layout.tsx`: `import '../global.css'`; `SplashScreen.preventAutoHideAsync()`, hidden once the session is restored; `QueryClientProvider` → `AuthProvider` → `Stack` (`headerShown: false`) with three `Stack.Protected` groups; a loading view while the profile loads; the profile-failure view with "Try again"; `OfflineScreen` overlay; `PortalHost`.
12. `app/(auth)/_layout.tsx` and `app/(auth)/sign-in.tsx`: SafeArea + KeyboardAvoidingView + ScrollView (`keyboardShouldPersistTaps="handled"`); `icon-input.tsx`; `forgot-password-dialog.tsx` (RNR AlertDialog); the gate's sign-out reason shown in the form-level `Alert`; autofill hints (`autoComplete="email"` / `"current-password"`, `keyboardType="email-address"`, `autoCapitalize="none"`).
13. `app/change-password.tsx`: same visual language as Sign-in (no picture exists for it); `autoComplete="new-password"`; on success, invalidate the profile query.
14. `app/(main)/_layout.tsx` and `app/(main)/index.tsx`: the placeholder with Sign out.
15. `src/features/connection/offline-screen.tsx`: lucide `WifiOff` icon (24 px, slate) with the heading and body.

**Phase 4 — Verification** (section 8)

## 8. Verification plan

1. **Static:** `pnpm typecheck` and `pnpm lint` from the root, with the actual output pasted. Start the dev server once first so Expo Router regenerates `.expo/types` for the new routes.
2. **Unit tests** (only when P-3 is done): `src/features/auth/gate.test.ts`, 4 tests for `resolveGate`: no session; non-technician role; deactivated or missing profile; temporary password vs ready. Run with `pnpm vitest run apps/mobile/src/features/auth/gate.test.ts`. The file is created only once Vitest resolves, otherwise `pnpm typecheck` fails.
3. **Throwaway script** `apps/mobile/scripts/verify.ts` (kept inside /mobile, deleted before the task closes), run with `pnpm tsx --env-file=apps/mobile/.env apps/mobile/scripts/verify.ts`. Credentials come from shell env vars and are never written to a file. Cases:
   - wrong password → `invalid_credentials`
   - manager sign-in → profile role `manager`
   - once P-1 is done, temp technician sign-in → `must_change_password: true`
   - `change-password` with 7 characters → `invalid_input`
   - `change-password` with the temp password → `same_password`

   The two `change-password` cases don't change data, and the successful change is left to manual QA.
4. **Live DB evidence** through Supabase MCP after manual QA: `select id, role, full_name, must_change_password, deactivated_at from profiles where email = '<tech>'`, showing `must_change_password = false`.
5. **Manual QA checklist:** one numbered click-through step per acceptance criterion in section 4, delivered in the end-of-task report.

## 9. Known limitations (expected)

- The web copies of `errors.ts` and the tokens are not updated: web has no `errors.ts` yet, and web is outside the boundary (Tech.md §5.3 asks for both in one PR).
- DB.md §9's password-change description differs from the deployed `change-password` Edge Function.
- The Change-password and offline layouts have no reference picture, so they follow the Sign-in style and are provisional.
- Sign out does not unregister a push token, because push does not exist yet.
- Technician-path criteria (8–11) cannot be shown on camera until P-1 is done.


## 10. Files

- **New** in `apps/mobile/`:
  - Config: `tailwind.config.js`, `global.css`, `babel.config.js`, `metro.config.js`, `nativewind-env.d.ts`, `components.json`
  - `src/lib/`: `utils.ts`, `large-secure-store.ts`, `query-client.ts`, `errors.ts`, `forms.ts`
  - `src/components/ui/*` (generated by RNR)
  - `src/features/auth/`: `gate.ts`, `gate.test.ts`, `auth-provider.tsx`, `schemas.ts`, `icon-input.tsx`, `forgot-password-dialog.tsx`
  - `src/features/connection/offline-screen.tsx`
  - Logo: `assets/images/logo.svg`, `src/components/logo.tsx` (shown on Sign-in, Change-password, loading, offline and main placeholder). Regenerated: `icon.png`, `android-icon-*.png`, `splash-icon.png`; `app.config.ts` splash and adaptive-icon background set to `#F8FAFC`.
  - Routes: `app/(auth)/_layout.tsx`, `app/(auth)/sign-in.tsx`, `app/change-password.tsx`, `app/(main)/_layout.tsx`, `app/(main)/index.tsx`
  - Throwaway: `scripts/verify.ts` (deleted before the task closes)
- **Modified:** `app/_layout.tsx`, `src/lib/supabase.ts`, `app.config.ts`, `package.json`
- **Deleted:** `app/index.tsx`
- **Reused as is:** `src/lib/database.types.ts` (profiles types), the deployed `change-password` Edge Function, the `profiles_select` RLS policy, and the token values in `apps/web/src/app/globals.css` (read only).

## Manual QA

Review date 2026-11-10. No criterion FAILed. Only criterion 15 could be verified without a device. The rest need a human on the Android build.

**Evidence**
- `pnpm typecheck` ran clean: `apps/mobile typecheck: Done`, `apps/web typecheck: Done`.
- `pnpm lint` ran clean: `apps/mobile lint: Done`, `apps/web lint: Done`.
- Supabase MCP: `profiles_select` allows `id = auth.uid()`, so a user can read their own row even with a temporary password. The `change-password` Edge Function is ACTIVE (v2, verify_jwt true).
- Supabase MCP profile rows:
  - Rene Jurcek: manager, `deactivated_at` set.
  - Jaka Sitijanor and Erik Cojz: active managers, `must_change_password = false`.
  - Five technicians (Tomaž Horvat, Marko Novak, Andrej Zupan, Aleš Vidmar, Simon Golob): all `must_change_password = true`.


**Steps**
6. Sign in as an active manager (for example Jaka Sitijanor). Expected: the app returns to Sign-in at once and shows "This app is for technicians. Managers and administrators use the Workdeck web app." The home screen is never shown.
7. Sign in as the deactivated manager (Rene Jurcek). Expected: "This account has been deactivated. Contact your manager." The app stays on Sign-in.

9. On Change-password, try these:
   - 7 characters → "Use at least 8 characters."
   - 73 characters → "Use 72 characters or fewer."
   - Valid password, different confirmation → "Passwords don't match."
   - The temporary password again → "Choose a password that's different from your temporary password."
   - A valid new password, matching confirmation → "You're signed in" placeholder.

   Then run `select id, role, full_name, must_change_password, deactivated_at from profiles where email = '<tech>'` via Supabase MCP. Expected: `must_change_password = false`.
12. Turn on airplane mode on Sign-in, then on the placeholder. Expected: full-screen "No internet connection" with the body text, covering the screen. Turn airplane mode off. Expected: the message disappears and the previous screen returns without a restart.
13. Type `čćšžđ` in the Email field. Expected: all five characters render in Inter, with no fallback boxes or font change.
14. Tap Email, then Password, with the keyboard open on a small screen. Expected: the focused field and the Sign in button stay visible. Press Next on Email → focus moves to Password. Press Done on Password → the form submits.

## Review notes (not criteria failures)

Uncertainties and deviations, kept separate from confirmed defects. None changes a verdict above.

- **Spec deviation, steps 5 and 14, §10:** `app/index.tsx` still exists as a `<Redirect>`, and the main route is `app/(main)/home.tsx`, not `app/(main)/index.tsx`. The spec says to delete `app/index.tsx`. Behavior is unconfirmed on device, so steps 1, 6 and 11 cover it.
- **Uncertain, not verified:** `signOut()` in `auth-provider.tsx` relies on `supabase.auth.signOut()` clearing the local session. If that call fails with a network or 5xx error, supabase-js may keep the local session. The gate-triggered sign-out for a manager or deactivated account runs only once per reason (the effect does not re-fire), so the user could stay on the loading spinner. I did not reproduce it. Using `{ scope: 'local' }` would avoid the question.
- **Not verified:** the gate unit test (`gate.test.ts`) and `scripts/verify.ts` do not exist, because `vitest` and `tsx` are not installed (P-3). `resolveGate` is therefore untested by a unit test.
- **Minor:** `@rn-primitives/portal` is imported in `app/_layout.tsx` but is not a declared dependency in `apps/mobile/package.json`. It resolves only because it is hoisted via `@rn-primitives/alert-dialog`. Hardcoded hex values (`#2563EB`, `#FFFFFF`) are used for spinners instead of tokens (AC-19).

## Change 2026-11-10: logo
Logo mark added everywhere (D-6, AC 1, section 5 and section 10 updated). `pnpm typecheck` and `pnpm lint` ran clean after the change (`apps/mobile typecheck: Done`, `apps/mobile lint: Done`). Not verified: how it looks on a device, the new app icon and splash (native rebuild needed), and how closely the traced shapes match the original logo.
