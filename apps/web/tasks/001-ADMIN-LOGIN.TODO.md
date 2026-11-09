# 001 — Administrator sign-in

| | |
| --- | --- |
| **Status** | TODO. The screens wait for the prototype. |
| **Build step** | PRD 12.4, step 1 (sign-in and the first administrator script) |
| **Date** | 2026-11-08 |
| **Sources** | `docs/PRD.md` sections 4, 5, 13 · `docs/DB.md` sections 4, 9, 10 · `docs/Tech.md` sections 6.3, 7.2, 7.3, 12.3 · `docs/Design.md` |

## Context

The system starts empty (PRD section 5). Nobody can sign in, and the web app has no Supabase client, no sign-in route, and no protected pages. `src/app/page.tsx` is still the setup check page. This task:

1. Creates the first system administrator with a setup script.
2. Adds one sign-in page that will later serve managers too.
3. Sends the administrator to a protected `/admin` shell.

Managers, the temporary password screen, and the administrator features (ADM-1 to ADM-6) come in later tasks.

Current state, checked on 2026-11-08 through the Supabase MCP:

- All 5 migrations are applied.
- There are 0 `auth.users`, 0 `profiles`, 0 `companies`, and no Edge Functions.
- `profiles_select` already lets every signed-in user read their own row. `private.is_system_admin()` already exists.
- **No migration is needed.**

## Decisions from the scoping questions (2026-11-08)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | Sign-in identifier | **Email only.** Supabase Auth has no usernames. There is no `admin` alias. |
| 2 | Administrator credentials | `admin@workdeck.com` / `workdeck`. No email is ever sent, so the address does not need a real mailbox. |
| 3 | Administrator password | **Permanent.** The script sets `must_change_password = false` for the system administrator only. All other accounts keep the temporary password rule. This is new decision **A-20** (step 2). |
| 4 | Temporary password screen | Out of scope. It is built in the manager task. |
| 5 | Prototype | The team supplies one. The sign-in and `/admin` screens are built only after it arrives. |
| 6 | `/admin` content | Shell only: name, email, and sign-out, with an empty area for companies. |
| 7 | Managers | Not handled in this task. A manager who signs in is signed out and shown a message. There is no `/dashboard` yet. |
| 8 | Routes | `/login` and `/admin`. `/` redirects based on the session. `/dashboard` is reserved for the manager task. |
| 9 | Administrator name | `System Administrator` |
| 10 | Running the script | Claude runs it. The secret key goes in the root `.env.local`, which Git ignores through `.env*`. Claude never opens that file. |

## Scope

**Included**

- `scripts/create-first-admin.ts`. It creates the administrator, or resets the password if the administrator already exists (A-18). It stays in the repository.
- The `/login` page, with Email, Password, and a sign-in button. All text is in English.
- Session handling with `@supabase/ssr`: a server client and `src/proxy.ts` for token refresh.
- `requireRole()` and a pure access decision function.
- The protected `/admin` shell with a Sign out button.
- `/` redirects to `/login` or `/admin`.
- Forced sign-out with a fixed message for any account that cannot use the web app yet:
  - Technician: "Technicians use the Workdeck Android app." (AC-2)
  - Manager, missing profile, or temporary password: "This account cannot sign in to the web app yet."
  - Deactivated account: "This account has been deactivated."
- Documentation of decision A-20.

**Excluded**

- Username sign-in, a "forgot password" flow, and remember-me
- The temporary password screen, the manager route, and `/dashboard`
- ADM-1 to ADM-6 functionality, profile settings, and email change
- Edge Functions, migrations, and anything mobile

## Acceptance criteria

| ID | Criterion |
| --- | --- |
| T-1 | The script creates an `auth.users` row for `admin@workdeck.com`. It also creates a `profiles` row with `role = system_admin`, `company_id = null`, `full_name = 'System Administrator'`, `must_change_password = false`, and `deactivated_at = null`. |
| T-2 | Re-running the script creates no duplicate. It resets the password to the value in `.env.local`, and `must_change_password` stays `false`. |
| T-3 | `/login` shows the Email and Password fields and a primary sign-in button, styled with tokens from `docs/Design.md` and laid out per the prototype. |
| T-4 | `admin@workdeck.com` / `workdeck` opens `/admin`, which shows "System Administrator", the email, and Sign out. |
| T-5 | A wrong password shows "Incorrect email or password.", stays on `/login`, and creates no session. |
| T-6 | An invalid email or empty password shows a message under the field, and no request is sent. |
| T-7 | Without a session, `/admin` and `/` redirect to `/login`. With an administrator session, `/` and `/login` redirect to `/admin`. |
| T-8 | Sign out returns to `/login`. Browser Back to `/admin` then lands on `/login`. |
| T-9 | Any non-administrator account is signed out and gets the matching message from the Scope section. This is checked by unit test, because no such accounts exist yet. |
| T-10 | No secret key reaches `apps/web`. Grepping for `SUPABASE_SECRET` and `sb_secret` in `apps/web` returns nothing. |
| T-11 | The session survives a page reload. |

## Architecture and design decisions

- **Sign-in is a Server Action**, so the server client sets the auth cookies (Tech.md 7.3).
  1. Validate with Zod.
  2. Call `signInWithPassword`.
  3. Read the caller's own `profiles` row through RLS.
  4. Run `resolveWebAccess`. If access is allowed, `redirect('/admin')`. If it is denied, call `signOut()` and return the message.
- **Pure access decision:** `resolveWebAccess(profile | null)` in `src/lib/access.ts` returns `{ allow, home }` or `{ deny, reason }`.
  - No profile: `not_available`
  - `deactivated_at` is set: `deactivated`
  - Technician: `technician`
  - System administrator without a temporary password: allow, with home `/admin`
  - Anything else: `not_available`

  The manager task changes only this function and adds `/dashboard`.
- **`requireRole(role)`** in `src/lib/auth.ts` is wrapped in React `cache` and called by every protected page (Tech.md 7.2).
  - No claims: redirect to `/login`.
  - Access denied: redirect to `/sign-out?reason=…`.
  - Wrong role: redirect to the caller's own home.
  - Otherwise it returns the profile.
- **Sign-out is a Route Handler**, at `src/app/(auth)/sign-out/route.ts`, because Server Components cannot clear cookies.
  - `POST`: the Sign out button's form.
  - `GET`: the forced sign-out from `requireRole`.

  Both call `signOut()` and redirect with 303 to `/login?reason=<key>`. The reason is checked against a fixed list, so arbitrary query text is never rendered.
- **`src/proxy.ts`** only refreshes the session with `getClaims()`, following the Supabase Next.js guide. It holds no role logic.
- **Error messages** live in `src/lib/errors.ts`, in English. They map Auth error codes and the reason keys:

  | Code | Message |
  | --- | --- |
  | `invalid_credentials` | "Incorrect email or password." |
  | `user_banned` | "This account has been deactivated." |
  | Rate-limit codes | "Too many attempts. Try again in a few minutes." |
  | Anything else | "Sign-in failed. Try again." |

- **Keys:** the web app uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, which already exist in `apps/web/.env.local`. The secret key exists only in the root `.env.local`, for `scripts/`.
- **UI:** shadcn/ui components (base-nova style) and the existing tokens in `src/app/globals.css`, with Lucide icons. No new tokens or custom components.

## Prerequisites

1. **Root `.env.local`**, created by the user and never opened by Claude:

   ```text
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   ADMIN_EMAIL=admin@workdeck.com
   ADMIN_PASSWORD=workdeck
   ```

2. **Supabase Auth settings** from DB.md section 10: sign-ups off, Confirm email off, and Secure password change off. Also confirm that the minimum password length accepts the 8-character `workdeck`.
3. **Prototype** for `/login` and the `/admin` shell. It is needed before step 8, not before steps 1 to 7.

## Implementation steps

1. **Save this spec** as `apps/web/tasks/001-ADMIN-LOGIN.TODO.md`. Done on 2026-11-08.
2. **Record A-20:**
   - PRD section 13: "The first administrator's password, set by the setup script, is permanent (`must_change_password = false`). Every other account gets a temporary password."
   - Tech.md section 6.3: replace "temporary password" accordingly.
   - Tech.md section 2.1, Forms row: add `@hookform/resolvers`.
   - DB.md section 9, last line: add `must_change_password = false`.
3. **Write `scripts/create-first-admin.ts`**, using root `@supabase/supabase-js` with the secret key and `auth: { persistSession: false }`.
   1. Look up a `profiles` row with `role = 'system_admin'` and the given email.
   2. **If the profile exists:** call `admin.updateUserById(id, { password })`, then make sure `must_change_password = false`. The Auth trigger already clears it.
   3. **If it does not exist:** call `admin.createUser({ email, password, email_confirm: true })`, then insert the profile. If the insert fails, call `admin.deleteUser`.
   4. Print a short result and exit non-zero on error.
   5. Run it with `pnpm tsx --env-file=.env.local scripts/create-first-admin.ts`.
4. **Install dependencies** (all versions from Tech.md section 2):
   - In `apps/web`: `@supabase/supabase-js@^2.119`, `@supabase/ssr@^0.12`, `zod@^4`, `react-hook-form@^7`, `@hookform/resolvers`
   - At the root, as a dev dependency: `vitest@^5`

   Add no `test` script and no Vitest config.
5. **Add `src/lib/supabase/server.ts`**, a `createServerClient` per request using `await cookies()`, with `getAll` and `setAll` (`setAll` in try/catch for Server Components). Also add **`src/proxy.ts`**, which refreshes the session with `getClaims()` and writes the cookies, with a matcher that skips static assets.
6. **Add the access and error helpers:**
   - `src/lib/access.ts`: `resolveWebAccess`, typed from `src/lib/database.types.ts`
   - `src/lib/access.test.ts`: at most 4 tests, for the administrator, technician, deactivated, and manager cases
   - `src/lib/auth.ts`: `getCurrentProfile` and `requireRole`
   - `src/lib/errors.ts`: the sign-in messages
7. **Add redirects:**
   - `src/app/(auth)/sign-out/route.ts`, the Route Handler for `GET` and `POST`
   - `src/app/page.tsx`: replace the setup check page with a redirect to `/login`, or to the home from `resolveWebAccess`
8. **After the prototype arrives, build the screens:**
   1. `pnpm --filter web exec shadcn add input label card` (plus `alert` and `field` if the prototype needs them).
   2. `src/app/(auth)/login/page.tsx`. It redirects to `/admin` if an administrator is signed in, and shows the `?reason=` message.
   3. `login-form.tsx`, a Client Component using React Hook Form and Zod.
   4. `actions.ts`, holding the `signIn` Server Action.
   5. `src/app/(admin)/admin/page.tsx`. It calls `requireRole('system_admin')` and shows the shell with the Sign out form.
9. **Verify** (next section), then write the end-of-task report in the CLAUDE.md format.

## Verification

1. **Static checks:** `pnpm typecheck` and `pnpm lint` both pass clean, with the output pasted.
2. **Database:** after step 3, query `auth.users` joined with `public.profiles` through the MCP and paste the row. Run the script a second time and query again to show there is still one row (T-1, T-2).
3. **Sign-in flow:** write `scripts/verify.ts` and run it with `pnpm tsx --env-file=apps/web/.env.local scripts/verify.ts`, using the publishable key only. Paste the output, then delete the file.
   1. Sign in with the correct credentials.
   2. Read your own profile through RLS. Expect `system_admin`.
   3. Run `resolveWebAccess`. Expect access allowed with home `/admin`.
   4. Sign in with a wrong password. Expect `invalid_credentials`.
   5. Sign out.
4. **Unit tests:** `pnpm vitest run apps/web/src/lib/access.test.ts` (T-9).
5. **Secret check:** grep `apps/web` for `SUPABASE_SECRET` and `sb_secret`. Expect no matches (T-10).
6. **Manual QA (on camera):**
   1. Open `/`. Expect to land on `/login`.
   2. Submit an empty form. Expect field messages and no request.
   3. Sign in with a wrong password. Expect "Incorrect email or password."
   4. Sign in with `admin@workdeck.com` / `workdeck`. Expect `/admin` showing "System Administrator" and the email.
   5. Reload. Expect to stay on `/admin`.
   6. Open `/login`. Expect to go back to `/admin`.
   7. Click Sign out. Expect `/login`.
   8. Press Back. Expect `/login`, not `/admin`.

## Known limitations after this task

- Managers and technicians cannot use the web app yet. They see a message.
- The administrator password is reset only through the script (A-18).
- The Auth settings are manual. The `errors.ts` copy in the mobile app is created when the mobile app is scaffolded (Tech.md 5.3).
