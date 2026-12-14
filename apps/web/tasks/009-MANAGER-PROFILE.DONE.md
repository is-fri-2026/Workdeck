# 009 — Manager Profile Settings

| | |
| --- | --- |
| **Status** | TODO |
| **Date** | 2026-12-07 |
| **App** | Web (manager) |
| **Requirements** | MGR-18, AC-20, A-28 |
| **Prototype** | None. The layout follows `docs/design.md`. |

## 1. Goal

Give the manager a page where they see their own account data and change their email and password.

- Read-only account card: name, email, role, company.
- Change email: new email plus the current password. It takes effect immediately.
- Change password: current password, new password and its confirmation.

The route `/profile` and the "Profile settings" item in the user menu already exist. [profile/page.tsx](apps/web/src/app/(manager)/profile/page.tsx) is only a stub, and no nav item is needed.

## 2. Conflicts with the current docs

- `docs/db.md` section 9 (line 1615) says later password changes use `supabase.auth.updateUser({ password, current_password })` and leaves the logging to this task. That route cannot write the activity log, because `account_log_password_changed` is `service_role` only (migration `20261108191643`). Step 1 replaces it with a new Edge Function.
- The existing `change-password` function only accepts accounts that still have a temporary password, so it cannot be reused.

## 3. Confirmed decisions (add to PRD section 13 as A-77 to A-80)

| ID | Topic | Decision |
| --- | --- | --- |
| A-77 | Profile data | The manager sees name, email, role and company, read-only. Only email and password can be changed. |
| A-78 | Email change | Immediate after the current password is entered, with no verification email (PRD "Changing email"). Uses the existing `change-email` Edge Function. |
| A-79 | Password change | The form asks for the current password, the new password (8 to 72 characters) and its confirmation. A wrong current password and a new password equal to the current one are refused. The session stays signed in. |
| A-80 | Logging | Each profile password change is written to the activity log as `password_changed` (A-28). |

## 4. Implementation

### Step 1: Documentation

- Add A-77 to A-80 to `docs/PRD.md` section 13.
- Update `docs/db.md` line 1615 and the Edge Function table with `change-own-password`.
- Add the endpoint to `docs/api/openapi.yaml`.

### Step 2: Edge Function `change-own-password`

New function in `supabase/functions/change-own-password/`, structured like `supabase/functions/change-password/index.ts`. Body: `{ current_password, new_password }`.

1. Check that the caller is signed in and active.
2. Verify the current password with a sign-in on a throwaway client. Fail with `wrong_password`.
3. Change the password through `PUT /auth/v1/user` with the caller's own token, so the session survives. Auth refuses an unchanged password with `same_password`.
4. Call `account_log_password_changed(actor)`. A logging failure is only logged, as in `change-password`.

No migration. Deploy through the Supabase MCP.

### Step 3: Page

[profile/page.tsx](apps/web/src/app/(manager)/profile/page.tsx): keep `requireRole("manager")`, then `PageHeader` and three `Card` sections: Account, Change email, Change password. Reuse `UserAvatar` and `ROLE_LABELS`.

### Step 4: Schemas and actions

In `apps/web/src/app/(manager)/profile/`:

- `schema.ts`: Zod. Reuse `emailField` from `lib/schemas/fields.ts`. The password schema has current, new and confirm fields.
- `actions.ts`: `changeEmail` (calls `change-email`) and `changePassword` (calls `change-own-password`). Order from Tech.md: `requireRole`, Zod, `invokeFunction`, `errorMessage`, `revalidatePath`. Reference: `app/(auth)/change-password/actions.ts`.

### Step 5: Forms

`change-email-form.tsx` and `change-password-form.tsx`: React Hook Form with `zodResolver`. Reuse `Field`, `InputGroup`, `Alert`, `Spinner` and the `PasswordField` show/hide pattern from `app/(auth)/change-password/change-password-form.tsx`. On success, show a message and reset the form.

### Step 6: Error messages

In `lib/errors.ts` add `wrong_password` ("Current password is incorrect.") and `same_email`. `invalid_credentials` reads "Incorrect email or password." and does not fit this screen.

## 5. Verification

1. `pnpm typecheck` and `pnpm lint`, with the real output.
2. Edge Function: one throwaway `scripts/verify.ts` (wrong current password, same password, success). Run it with `pnpm tsx scripts/verify.ts`, paste the output, delete the file.
3. Database through the Supabase MCP: the new `password_changed` row in `activity_logs`, and `profiles.email` after an email change.
4. Manual QA: open Profile settings from the user menu. Change the email with a wrong and a correct password. Change the password with mismatched, same, wrong-current and valid values. Sign out and sign in with the new credentials.
