# Workdeck: Technical Design

| | |
| --- | --- |
| **Status** | Ready for build step 1. Items to confirm during the build are in section 15. |
| **Date** | 2026-11-07 |
| **Based on** | `docs/PRD.md` and `docs/DB.md` dated 2026-11-07, plus the decisions in section 15.1 |
| **Versions and terms checked** | 2026-11-07. Sources are in section 15.3. |

This document defines the tech stack and how Workdeck is built. Other documents own the rest:

| Topic | Source |
| --- | --- |
| Features, rules, and scope | `docs/PRD.md` |
| Tables, access rules, SQL, and function contracts | `docs/DB.md` |
| Visual design | `docs/Design.md` |
| Working rules and verification | `Claude.md` |

## 1. Overview

Workdeck has two applications on one Supabase backend. The system administrator and managers use the web app, and technicians use the Android app.

```mermaid
flowchart LR
  web["Web app (Next.js on Render)<br/>Administrator and managers"]
  mobile["Android app (Expo APK)<br/>Technicians"]

  subgraph supabase["Supabase"]
    db[("PostgreSQL<br/>RLS and functions")]
    auth["Auth"]
    storage["Storage"]
    realtime["Realtime Broadcast"]
    edge["Edge Functions"]
  end

  ors["openrouteservice"]
  tiles["OpenFreeMap tiles"]
  gmaps["Google Maps"]
  push["Expo Push and FCM"]

  web --> supabase
  mobile --> supabase
  edge --> ors
  edge --> push
  push --> mobile
  mobile --> tiles
  mobile -->|"URL link"| gmaps
```

Three rules shape the implementation:

1. **Reads go through RLS.** Both apps read tables with the signed-in user's token.
2. **Writes go through the backend.** Clients have `SELECT` only, so every write calls a database function or an Edge Function (`docs/DB.md` section 1).
3. **Apps never decide a business rule.** An app can hide a button, but the database function makes the decision and returns a stable error code.

## 2. Tech stack

Version lines are the current releases on the date above. For Expo-managed packages, `npx expo install` chooses the exact version.

**A library that is not listed here must be added to this document before it is used.** Packages installed by the scaffolds, and required peers of listed libraries, do not need their own row.

### 2.1 Shared

| Area | Choice | Version | Used for |
| --- | --- | --- | --- |
| Runtime | Node.js | 24 (24.3 or later) | Local tools and builds |
| Workspace | pnpm workspaces | 12.x | Monorepo with one lockfile |
| Language | TypeScript | 6.0.3, pinned | Both apps and scripts |
| Database client | `@supabase/supabase-js` | 2.119 (DB.md needs 2.102 or later) | Reads, RPC, Auth, Storage, Realtime |
| Forms | React Hook Form, Zod, `@hookform/resolvers` | 7.x, 4.x, 7.x | Form state and input validation. Edge Functions validate their input with the same Zod major, as `npm:zod@4`. |
| Dates | `date-fns`, `@date-fns/tz` | 4.x, 1.5 | Formatting and `Europe/Ljubljana` math |
| Scripts | `tsx` | 4.x | `scripts/*.ts` |
| Unit tests | Vitest | 5.x | Rare pure-function tests only (section 14) |

TypeScript is pinned because the npm `latest` version (7.0.2) is outside the range of `typescript-eslint` 8.72, which requires a version below 6.1.0. Using 7.x would break `pnpm lint`.

### 2.2 Web

| Area | Choice | Version | Used for |
| --- | --- | --- | --- |
| Framework | Next.js App Router | 16.4.5 or later | Web app. 16.4.5 is the security release of 2026-11-03. |
| Supabase on the server | `@supabase/ssr` | 0.12 | Cookie sessions |
| Styling | Tailwind CSS | 4.x | Design tokens and layout |
| Components | shadcn/ui | CLI 4.x | Shared UI components |
| Icons | `lucide-react` | 1.x | Outline icons (`docs/Design.md` section 6.1) |
| Drag and drop | `@dnd-kit/core` | 6.3.1 (checked at install, 2026-11-27) | Scheduling on the manager calendar (section 7.5) |
| Charts | shadcn/ui Chart on `recharts` | 3.x | Technician weekly charts (A-34) and dashboard mini charts (A-43) |
| Font | Inter through `next/font` | | With the `latin` and `latin-ext` subsets |
| AI | Vercel AI SDK (`ai`) | 7.x | AI order drafting (MGR-19, section 7.6) |
| AI provider | `@ai-sdk/google` | 4.x | Gemini models for the AI SDK |
| Lint | ESLint with `eslint-config-next` | 16.4 | `pnpm lint` |

Charts on the web use the shadcn/ui Chart component, which wraps `recharts`. Metric cards show plain values and use no chart, except the dashboard's completed and average cards, which add a 7-day mini chart (A-43). The dashboard's urgent and active cards add a split by status (A-43), fed by `get_work_order_counts`. It has no axes or tooltip, only a bar per labelled row, so it is plain HTML in `DashboardStatusSplit` rather than a `recharts` chart.

### 2.3 Mobile

| Area | Choice | Version | Used for |
| --- | --- | --- | --- |
| Framework | Expo SDK | 58 (React Native 0.88, React 19.3.0) | Android app |
| Development build | `expo-dev-client` | Expo-managed | Needed by the `development` EAS profile (section 13.2) |
| Navigation | Expo Router | 58 | File-based routes |
| Components | React Native Reusables | CLI 0.7 | Shared UI components |
| Styling | NativeWind with Tailwind CSS 3 | 4.2.7 | Design tokens. Stable NativeWind requires Tailwind 3. |
| Server state | `@tanstack/react-query` | 5.x | Loading, caching, and refreshing |
| Connection | `@react-native-community/netinfo` | 12.x | Offline message (TEC-15) |
| Session storage | `expo-secure-store`, AsyncStorage, `aes-js`, `react-native-get-random-values` | Expo-managed | Encrypted session |
| URL support | `react-native-url-polyfill` | Latest | Required by the Supabase React Native setup |
| Map | `@maplibre/maplibre-react-native` | 11.x | In-app map and route |
| Location | `expo-location` | Expo-managed | Route origin, foreground only |
| Photos | `expo-image-picker`, `expo-image-manipulator`, `expo-file-system` | Expo-managed | Capture, resize, and read for upload |
| Signature | `react-native-signature-canvas`, `react-native-webview`, `base64-arraybuffer` | 5.x, 14.x, latest | Signature capture and upload |
| Chart | `react-native-gifted-charts`, `react-native-svg`, `expo-linear-gradient` | 1.4, 15.x, Expo-managed | Weekly chart (TEC-13) |
| Push | `expo-notifications` | Expo-managed | Tokens, receiving, and tapping |
| Keyboard | `react-native-keyboard-controller` | 1.22.x, Expo-managed | Keeps the focused form field above the keyboard (section 8.1). Native code, so adding it needed a new development build and APK. |
| Time zones | FormatJS polyfills | Latest | Needed by `@date-fns/tz` on Hermes (section 11) |
| Icons | `lucide-react-native` | 1.x | Outline icons |
| Font | Inter through `@expo-google-fonts/inter` | Latest | Interface font |
| Lint | ESLint with `eslint-config-expo` | 58 | `pnpm lint` |

### 2.4 Backend and services

| Area | Choice | Plan | Used for |
| --- | --- | --- | --- |
| Backend | Supabase with PostgreSQL 17 | Free | Database, Auth, Storage, Realtime, Vault |
| Server functions | Supabase Edge Functions with `npm:@supabase/server@1` | Free | Privileged actions and provider calls |
| Backend tooling | Supabase MCP | | Migrations, types, advisors, deployment |
| Data export | Supabase CLI | | Backups only (section 12.1) |
| Web hosting | Render web service, running the Docker image | Free | Web app (section 13.1) |
| CI and deployment | GitHub Actions | Free | Checks on pull requests, then image, deployment, and live check after a merge (section 13.4) |
| Container image | Docker, stored in GitHub Container Registry (GHCR) | Free | The image that Render runs (section 13.4) |
| Mobile builds | EAS Build | Free | APK with an install link |
| Push | Expo Push with FCM V1 | Free | Android notifications |
| Map tiles | OpenFreeMap | Free, no key | Map display |
| Geocoding and routes | openrouteservice on `api.heigit.org` | Standard (free) | Coordinates and routes |
| Driving | Google Maps URLs | No key | Route opened outside the app |
| AI | Gemini API through Google AI Studio | Free | AI order drafting (section 7.6) |

### 2.5 Deliberately not used

| Not used | Reason |
| --- | --- |
| Turborepo | Two apps do not need task caching (T-1) |
| `packages/` | Each app keeps its own copies (T-2, section 5.3) |
| Local Supabase stack | The team uses one hosted project (T-8) |
| Cache Components, `use cache`, `unstable_cache` | Pages hold per-company data, and the November 2026 Next.js advisories include cross-tenant cache disclosures |
| EAS Update | Delivery is an APK (PRD section 12.1) |
| Error tracking service | Render and Supabase logs are enough for a demo |

## 3. Why this stack

- **One set of rules for two apps.** Status logic lives in PostgreSQL functions, so web and mobile cannot disagree about PRD section 6.4.
- **Company isolation is enforced by the database.** RLS holds even for direct API calls (AC-1), so a bug in an app cannot show another company's data.
- **No separate server to run.** Supabase covers the database, sign-in, files, live updates, and server functions. That suits a team of two.
- **One language and one UI model.** TypeScript and React run on both sides, so each developer can read the other's code and review it.
- **A consistent interface with little effort.** shadcn/ui and React Native Reusables work the same way, and both use the tokens from `docs/Design.md`.
- **Android delivery without a store.** EAS builds an APK and gives an install link, and Expo Push gives one API for notifications.
- **No cost for the demo.** Every service has a free plan that fits the first version (section 12.2).

## 4. One known weakness

Core business rules live in PL/pgSQL functions tied to Supabase. They are harder to debug and review than TypeScript, and leaving Supabase would mean rewriting the RLS, Realtime, and Storage rules. The thin function contracts and stable error codes in `docs/DB.md` reduce the daily cost, but not the lock-in.

## 5. Repository and workspace

### 5.1 Structure

```text
workdeck/
├── apps/
│   ├── web/                     # Next.js: administrator and managers
│   │   ├── src/
│   │   └── tasks/               # Feature specifications
│   └── mobile/                  # Expo: technicians
│       ├── app/
│       ├── src/
│       └── tasks/               # Feature specifications
├── supabase/
│   ├── migrations/              # Versioned SQL
│   ├── functions/               # Edge Functions, with _shared/ for common code
│   └── config.toml
├── scripts/
│   └── create-first-admin.ts    # One-off setup script
├── docs/
├── Claude.md
├── README.md
├── package.json
└── pnpm-workspace.yaml
```

### 5.2 Workspace setup

`pnpm-workspace.yaml`:

```yaml
packages:
  - apps/*
```

Root `package.json`:

```json
{
  "private": true,
  "packageManager": "pnpm@12.18.0",
  "scripts": {
    "typecheck": "pnpm -r typecheck",
    "lint": "pnpm -r lint"
  }
}
```

The root also holds `tsx`, `vitest`, `typescript`, and `@supabase/supabase-js` as dev dependencies for scripts. There is no `test` script. Each app defines its own `typecheck` and `lint`.

Rules for Expo in pnpm:

- Installs use `nodeLinker: hoisted`, set in `pnpm-workspace.yaml`. Reason (2026-11-09): with pnpm's isolated installs, the Android build failed on Windows in the C++ build of `react-native-worklets` with `ninja: error: manifest 'build.ninja' still dirty after 100 tries`. The `.pnpm/<name>@<version>_<hash>/node_modules/` folders pushed CMake file paths to 291 characters, and the ninja 1.10.2 bundled with CMake 3.22.1 cannot read paths over 260 characters, even with Windows long paths enabled. Hoisting removes about 80 characters from each path. After pulling this change, delete every `node_modules` folder and run `pnpm install` once.
- Use `expo/metro-config` with no manual `watchFolders`, because Expo configures Metro for monorepos.
- Each app must resolve one copy of React. The mobile app must also resolve one copy of React Native, which `pnpm why --depth=10 react-native` confirms.
- Web and mobile can differ in React patch version and Tailwind major version, because each app has its own dependencies.
- Run `npx expo install` from `apps/mobile` to add Expo-managed packages.

### 5.3 Code kept in both apps

There is no shared package, so these files exist in both apps. **A change to any of them updates both apps in the same pull request.**

| Copy | Web | Mobile | What keeps it aligned |
| --- | --- | --- | --- |
| Database types | `src/lib/database.types.ts` | `src/lib/database.types.ts` | Generated output written to both files |
| Labels | `src/lib/labels.ts` | `src/lib/labels.ts` | Typed as `Record` over generated enums, so a new enum value fails `pnpm typecheck` |
| Error messages | `src/lib/errors.ts` | `src/lib/errors.ts` | English messages for the codes in `docs/DB.md` section 8.1 |
| Design tokens | `src/app/globals.css` | `global.css`, `tailwind.config.js` | Values come only from `docs/Design.md` section 2 |
| Time helpers | `src/lib/time.ts` | `src/lib/time.ts` | Same function names and behavior (section 11) |

## 6. Backend

`docs/DB.md` holds the schema, policies, SQL, and function contracts. The backend is shared (T-10): whoever builds a feature writes its migration and Edge Function changes, and the other developer reviews them before they are applied.

### 6.1 Migrations

All Supabase work goes through the Supabase MCP, scoped to the Workdeck project.

1. Write `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql`, and get it reviewed.
2. Apply the same SQL with `apply_migration`. If `list_migrations` records a different version than the file name, rename the file to match.
3. Run `get_advisors` for security and performance, and fix what it reports.
4. Run `generate_typescript_types`, and write the output to both apps.

Never edit an applied migration. Add a new one. Vault secrets and project settings (`docs/DB.md` sections 7.4 and 10) are manual, one-time steps and stay out of migrations.

### 6.2 Edge Functions

`docs/DB.md` section 9 lists the functions and their steps. Each has a folder in `supabase/functions/`, with common code in `_shared/`. Deploy with `deploy_edge_function`, and set secrets with `create_edge_function_secret`. Failures return JSON with the same codes as the database (`docs/DB.md` section 8.1).

Functions called by users are written as `export default { fetch: withSupabase({ auth: 'user' }, handler) }`, with `withSupabase` from `npm:@supabase/server@1`. The handler receives `(req, ctx)`:

- `ctx.userClaims`: the verified caller, the source of `p_actor_id`.
- `ctx.supabase`: runs as the caller, with RLS.
- `ctx.supabaseAdmin`: bypasses RLS, for the Admin API and service-only functions.

`send-push` is called by the database, so it uses `withSupabase({ auth: 'secret' }, ...)`, with `verify_jwt = false` under `[functions.send-push]` in `supabase/config.toml`. This mode compares the `apikey` header with the secret key named `default`, so the Vault `secret_key` must hold that key.

Checked on 2026-11-08 with the first functions (`create-company`, `create-account`, `reset-password`, `deactivate-account`, `change-password`):

- User tokens are signed with ES256 and carry a key ID, which `withSupabase({ auth: 'user' })` requires. The gateway accepts them with `verify_jwt = true`, so these functions keep the default.
- `deploy_edge_function` takes each file by its path under `supabase/functions/`: the entry point as `<name>/index.ts` and shared code as `_shared/<file>.ts`, so the relative imports work unchanged.
- The Admin API's password update ends every session of that user. That is wanted for a reset, but not when users change their own password, so `change-password` calls Auth's user endpoint with the caller's token (`docs/DB.md` section 9).
- Edge Function code is outside `pnpm typecheck` and `pnpm lint`. Type errors surface only when a function runs.

### 6.3 First administrator

`pnpm tsx --env-file=.env.local scripts/create-first-admin.ts` reads the project URL, secret key, email, and password from the root `.env.local`, then follows `docs/DB.md` section 9. The password is permanent, so the script sets `must_change_password = false` for this account only (PRD A-20). The script stays in the repository, because A-18 also uses it to reset the administrator's password.

## 7. Web app

### 7.1 Structure

Route groups in `apps/web/src/app/` separate the roles: `(auth)`, `(admin)`, and `(manager)`. Route names inside them are decided per feature, from the prototypes (PRD section 12.3). Other code sits in `src/components/ui/` (shadcn/ui), `src/components/<feature>/`, and `src/lib/`, which holds `supabase/`, `auth.ts`, and the files from section 5.3.

| Route | Group | Who | Since |
| --- | --- | --- | --- |
| `/login`, `/sign-in`, `/sign-out` | `(auth)` | Everyone | Task 001 |
| `/change-password` | `(auth)` | Any web account with a temporary password. Every other page sends such an account here first. | Task 002 |
| `/admin`, `/admin/companies/[id]`, `/admin/managers`, `/admin/activity` | `(admin)` | System administrator | Task 002 |
| `/dashboard` | `(manager)` | Manager. Metric cards that open filtered orders, today's active orders, and New work order. | Task 006 (a placeholder since Task 002) |
| `/team` | `(manager)` | Manager. Technician cards with search and filters. | Task 003 |
| `/team/[id]` | `(manager)` | Manager. Technician profile, stats, recent orders, weekly charts, Assign work order, and account actions. A technician of another company, a deactivated one, or an unknown ID is a 404. | Task 004 |
| `/team/[id]/orders` | `(manager)` | Manager. All orders of one technician with filters. | Task 004 |
| `/orders` | `(manager)` | Manager. All company orders with status filters (including the Open and Active groups), a priority filter, search and a date range. A selected order opens in a details panel (beside the list from 1280 px, a sheet below), with edit and cancel. | Task 005 |
| `/calendar` | `(manager)` | Manager. Technician timeline in Day, Week and Month views, with the unassigned orders panel and drag-and-drop scheduling. A selected order opens in the details panel in place of the unassigned panel. | Task 008 |

Admin list filters live in the URL (`q`, `manager`, `status`, `company`, `action`, `page`), so they survive a reload. The same holds for the manager screens: `/team` uses `q`, `status`, `specialization` and `page`. `/team/[id]` uses `week` (the Monday as `YYYY-MM-DD`). `/team/[id]/orders` uses `q`, `status`, `priority`, `category`, `from`, `to` (appointment dates, `YYYY-MM-DD`) and `page`. `/orders` uses `q`, `status`, `priority`, `from`, `to`, `finished`, `page`, `order` (the ID of the order open in the details panel) and `edit` (`1` opens the Edit sheet of that order). `status` also takes the groups `open` and `active` (A-44), and `finished` is a finish day (`YYYY-MM-DD`). `/calendar` uses `view` (`day`, `week` or `month`), `date` (`YYYY-MM-DD`), `q`, `availability`, `specialization` and `order` (A-57).

### 7.2 Sessions and access

- **Clients:** `createBrowserClient` for Client Components, and a new `createServerClient` per request for Server Components and Server Actions.
- **Session refresh:** `src/proxy.ts` calls `getClaims()` and writes the refreshed cookies and the cache headers from `setAll`. Tokens refresh nowhere else, because refreshing in several places can sign users out.
- **On the server:** use `getClaims()`, or `getUser()` when a fresh record is needed. Never trust `getSession()`.
- **Role check:** `requireRole()` reads the caller's `profiles` row and is wrapped in React `cache`. Every page and Server Action calls it, because a layout does not re-render on every client navigation.
- **Role check results:** a temporary password redirects to the password change screen, a technician is signed out with a message (AC-2), and an administrator or manager on the other role's routes goes to their own area.
- **Sign-in:** `POST /sign-in` is a Route Handler, not a Server Action. A Server Action that sets a cookie makes Next.js re-render `/login`, which redirects a signed-in visitor at once and would remove the sign-in loader. The handler checks that the `Origin` matches the host, as a Server Action does, and returns the account's home. The form shows the loader and navigates there.
- **Keys:** the web app holds only the publishable key, so the secret key never reaches Next.js or Render.

### 7.3 Reading and writing

Server Components read through table selects and the read functions, and create short-lived signed URLs for photos and signatures. Server Actions write, always in this order:

1. Call `requireRole()`.
2. Validate the input with Zod.
3. Call `supabase.rpc(...)` or `supabase.functions.invoke(...)`.
4. Map any error code to an English message through `errors.ts`.
5. Revalidate the route, and return either success or the message.

`docs/DB.md` sections 8 and 9 list the functions to call.

### 7.4 Live updates

A Client Component in the manager layout subscribes to the private channel `company:{company_id}:orders`. On `order_changed`, and after a reconnect, it calls `router.refresh()`. The call is debounced by about one second, because one database function can send several events.

Since task 008 this is `ManagerRealtime` in `components/manager/manager-realtime.tsx`, the web app's first subscription. It uses the browser client from `lib/supabase/client.ts` (`createBrowserClient`), which reads the session from the cookies that `proxy.ts` refreshes. Its background token refresh is off, so the proxy stays the one place that refreshes tokens in the background. It calls `supabase.realtime.setAuth()` before `subscribe` (section 15.2).

The notification center gets its first list from the server, then adds each `notification_created` payload from `user:{user_id}:notifications` without a page reload (AC-16).

Since task 014 this is `NotificationsBell` in `components/manager/notifications-bell.tsx` (MGR-17, A-86):

- **First list:** the manager layout reads the latest 20 `notifications` and the unread count through RLS, in the same `Promise.all` as the company, and passes them through `ManagerHeader`.
- **Live:** it calls `setAuth()` and joins `user:{user_id}:notifications`, like `ManagerRealtime`. Each `notification_created` payload is checked with Zod and kept in client state. After a reconnect it calls `router.refresh()`, so missed notifications come with the layout.
- **Merge:** `lib/notifications.ts` holds the pure logic. `mergeNotifications` drops duplicates by ID, and the server row wins because it carries `read_at`. `unreadCount` adds the live notifications the server count does not include yet.
- **Read state:** the Server Action `markNotificationsRead` in `app/(manager)/notification-actions.ts` calls `mark_notifications_read` and revalidates the layout. `useOptimistic` with `markRead` shows the read state until the revalidated layout arrives, and reverts it on an error, the same pattern as the calendar (section 7.5). A row click navigates to `/orders?order=<id>` before it starts the action, because a navigation started while a Server Action is pending discards that action's refreshed layout.

### 7.5 Manager calendar

A custom resource timeline covers MGR-3, MGR-14 to MGR-16 and AC-13 (A-57 to A-69). Calendar libraries lay technicians out as columns, and the prototype needs them as rows, so the timeline is built from CSS grid, `date-fns` and `@date-fns/tz`, with `@dnd-kit/core` for dragging. The components live in `src/components/manager/calendar/`, and the pure math in `src/lib/calendar.ts`.

- **Views:** Day, Week and Month, with technicians as rows and weeks starting on Monday. One scroll container holds the grid, with a sticky hour header and a sticky technician column.
- **Day positions:** a block's left edge and width come from real instants against the start of the Ljubljana day, so the 23-hour and 25-hour days around a daylight saving change are drawn correctly. Overlapping blocks and breaks in one row get their own lanes (`layoutLanes`).
- **Dragging:** a `DndContext` with the pointer and keyboard sensors. Unassigned cards, changeable blocks, and their right-edge resize handles are draggable. Day rows, Week day cells and the unassigned panel are drop targets. `pointerToSlot` snaps a Day drop to 15 minutes, and `weekDropStart` keeps the Ljubljana clock time on a Week drop.
- **Writes:** every drop is confirmed in a popover, then the Server Action `scheduleOrder` in `app/(manager)/calendar/actions.ts` calls `schedule_work_order`, one atomic write for the slot and the technicians (`docs/DB.md` section 8.2). `useOptimistic` shows the change until the revalidated page arrives, and reverts it on an error.
- **Entries:** `get_calendar_entries` gives one row per order and technician, and `technician_breaks` are read directly through RLS. A started block is filled from the technician's own start to their finish, or to now while they work, over a dashed outline of the planned slot (A-62).
- **Free or busy:** the assign popover marks technicians with `overlaps` and `conflictsAt` from `lib/ai/schedule.ts` over the entries already loaded (A-49). The MGR-7 warning comes from the server through `checkScheduleConflicts`.
- **Data:** the view, date, filters and open order live in the URL, so the server loads the visible range. Realtime (section 7.4) refreshes the page when an order changes.

### 7.6 AI order drafting

MGR-19 and A-47 to A-56 define the behavior. The Create work order sheet has a Describe with AI mode, and the Server Action `draftOrderWithAi` in `app/(manager)/orders/ai-actions.ts` builds a proposal. **It never writes.** The order is saved only by the existing `createWorkOrder`, when the manager clicks Create order.

1. **Extract:** one `generateText` call with `Output.object` turns the description into nullable order fields.
2. **Agent:** a second `generateText` call with read-only tools and `toolChoice: 'required'`. It stops at `submit_proposal`, a tool without `execute`, or after 6 steps.
3. **Sanitize:** `sanitizeProposal` in `lib/ai/proposal.ts` checks the agent's answer in code. Unknown technicians are dropped. A contact number whose digits are not in the description is removed. Minutes snap to the duration choices. Conflicts, alternatives, and the suggested slot are recomputed from the same rows the tools read. When the description gives a time and nobody suitable is free then, the agent only names the suitable technicians: code picks the suggested slot, the free start nearest to the requested time, before or after it, on the requested day or the next working days (A-51).

| Tool | Reads |
| --- | --- |
| `list_technicians` | Active technicians of the company with their specializations, from `profiles` |
| `check_availability` | Free or busy per technician for a slot, the overlapping orders, and the minutes already booked that day |
| `find_free_slots` | One free start per day in the next 5 working days, from `companies.working_days`, `work_start`, and `work_end`, or Monday to Friday 08:00 to 16:00. Without a time in the description, each is the day's earliest, earliest day first. With a time, the search starts on that day, each start is the one nearest to that time, and the nearest comes first. Each slot also lists the other technicians who are free then, so the agent can offer alternatives (A-55) |
| `submit_proposal` | Nothing. Its input is the final proposal. |

The tools read through the manager's Supabase client, so RLS applies, and no database function is needed. Busy time is one select of `order_technicians` joined to `work_orders` in `waiting`, `scheduled`, or `in_progress` (A-49). The overlap and slot math lives in `lib/ai/schedule.ts`.

`lib/ai/` holds no `server-only` import, and it imports other `lib/` files by relative path, not `@/`. So `scripts/verify.ts` can call `draftWorkOrder` with a signed-in client, without the app's path alias. Calls use `thinkingLevel: 'low'`, because Gemini 3 thinks deeply by default and is too slow for a form. The whole draft has a 90-second limit.

**Model fallback.** `lib/ai/model.ts` lists five Gemini models, tried in this order: `gemini-3.5-flash-lite`, `gemini-3.6-flash`, `gemini-3-flash-preview`, `gemini-3.1-flash-lite`, and `gemini-3.5-flash`. `GEMINI_MODELS`, a comma-separated list, replaces it. `withModelFallback` in `lib/ai/fallback.ts` runs the extract call, and then the agent call, on the first model, and moves to the next model when one fails:

- on any API error except 401 and 403, which fail for every model. That covers 429 (free-tier limit), 503 ("high demand"), 404 (a removed model), and 400 (a request the model does not accept).
- on an answer that does not fit the schema.
- when one attempt takes longer than 20 seconds for extract, or 40 seconds for the agent.

The agent call is never split between models: when it fails part way, the next model starts it over, and the steps the failed attempt logged are dropped. A model that fails is tried after the others for the next 2 minutes, so the next draft does not wait on it. This memory lasts as long as the server process. Calls use `maxRetries: 0`, because the next model replaces a retry. When every model fails, the last error decides the message. A 429 or 503 becomes "AI is busy", and a timeout becomes "AI took too long". A missing key becomes "AI drafting is not available". Each points the manager to manual entry.

Each draft costs about 3 to 5 model requests: 1 to extract and 2 to 4 agent steps. The prompt asks for `list_technicians` and `check_availability` in the same step to save requests. A switch to the next model adds the requests of the call it starts over.

## 8. Mobile app

### 8.1 Project setup

Create the project with `npx create-expo-app@latest --template default@sdk-58`, because the default template still gives SDK 57, and set `platforms: ["android"]` in `app.config.ts`. Expo Go is not used, because MapLibre needs custom native code, so development runs on a development build (section 13.2).

Routes live in `app/`: `_layout.tsx` (polyfills, providers, and the session gate), `(auth)`, and `(main)`, which holds the tabs, `orders/[id]/` (order details, field work, and the signature screen), notifications, and the account screens. The prototypes decide the navigation inside `(main)`. Other code sits in `src/components/ui/` (React Native Reusables), `src/features/`, and `src/lib/`.

The app is edge-to-edge, so Android never resizes the window for the keyboard. `KeyboardProvider` from `react-native-keyboard-controller` wraps the root layout with `statusBarTranslucent`, `navigationBarTranslucent` and `preserveEdgeToEdge` set explicitly. Without them, the provider moves the content inside the system bars wherever it can't detect edge-to-edge, as in Expo Go, which leaves white bars above and below the app. The library's development warning that these props are redundant is silenced with `LogBox.ignoreLogs`. The form screens (sign-in, the first password change, Change email, Change password) scroll in `KeyboardAwareScroll` (`src/components/keyboard-aware-scroll.tsx`). It keeps the focused field 24 dp above the keyboard as it opens and when focus moves. React Native's `KeyboardAvoidingView` waits until the keyboard has fully opened, and it can still leave the field covered.

### 8.2 Sessions and access

The client follows the Supabase Expo guide, with `storage: new LargeSecureStore()`, `autoRefreshToken: true`, `persistSession: true`, and `detectSessionInUrl: false`.

- `LargeSecureStore` keeps the encrypted session in AsyncStorage and its key in SecureStore, because SecureStore values are limited to 2,048 bytes.
- An `AppState` listener calls `startAutoRefresh()` when the app becomes active and `stopAutoRefresh()` otherwise.
- The root layout reads the caller's `profiles` row. No session opens `(auth)`, a temporary password opens the password change screen, and any role other than technician is signed out with a message (AC-2).

### 8.3 Loading data

TanStack Query owns all server data, with an in-memory cache only, because there is no offline mode.

- **Offline:** `onlineManager` uses NetInfo, and a full-screen message says that an internet connection is required (TEC-15, AC-15).
- **Refresh:** `focusManager` uses `AppState`, so data refreshes when the technician returns to the app.
- **Writes:** mutations call an RPC with `retry: false`, then invalidate the related queries. There are no optimistic updates, because the server decides the rules.
- **Notifications:** a `notification_created` event or a received push invalidates the order and notification queries.
- **Open order:** polls every 30 seconds while `In progress`, because technicians have no order channel (`docs/DB.md` section 7.1) and colleagues share the checklist and photos.
- **Active order (A-76):** `useActiveOrder()` reads the technician's own `order_technicians` row that is `working` or `on_break`. The partial unique index on that table allows at most one. Home and Calendar refetch it on focus and on pull to refresh, and every field-work mutation invalidates it.

### 8.4 Field work

`docs/DB.md` sections 8 and 9 list the functions to call.

- **Clock:** the screen shows time from the server's `started_at` and the technician's breaks, with a local tick. Saved times use the database's `now()`, and `work_seconds` is the final value, so a wrong phone clock cannot change statistics.
- **Signature prompt (A-12):** after `finish_work`, the app reloads the order. Status `In progress` with `finished_at` set means that everyone has finished and a signature or reason is missing, so the app prompts for one. This works because technicians cannot read colleagues' states.
- **Photos (T-7):** take or pick a photo with `expo-image-picker`, resize it with `expo-image-manipulator` to about 1,600 px on its longest side as JPEG at about 70% quality, upload the `ArrayBuffer` with `upsert: false`, then call `add_order_photo`. On `photo_limit_reached`, remove the uploaded file (`docs/DB.md` section 6.2).
- **Signature:** decode the base64 PNG from `react-native-signature-canvas` with `base64-arraybuffer`, upload it, call `record_signature` with the signer name, then remove the old path it returns. Scrolling is disabled while the technician draws.
- **Contact number (TEC-17, A-9, AC-21):** bold, underlined brand blue text with a phone icon (`docs/Design.md` section 5.8). Tapping it calls `Linking.openURL('tel:...')`. When no app on the phone can open the link, a line under the number says so; Help & support (TEC-20) does the same for its email and phone.
- **Weekly calendar (TEC-4):** a custom Monday-to-Sunday view built from React Native Reusables and date-fns (T-6).
- **Chart (TEC-13):** a gifted-charts bar chart fed by `get_my_weekly_completed`, styled as `docs/Design.md` section 5.5 describes.

## 9. Maps and routes

PRD section 10 defines the behavior (TEC-6, AC-14). The map and route button appear after the technician accepts. Run the short Android test from PRD section 14 with real addresses before building this feature.

**Route flow:** the app asks for foreground location with `expo-location`, then calls `order-route` with the order ID, plus the position if available. `docs/DB.md` section 9 defines the function's steps. It returns the destination and a GeoJSON line, which the app draws with MapLibre, using the style `https://tiles.openfreemap.org/styles/liberty` and keeping the attribution visible.

**Provider endpoints.** The old host `api.openrouteservice.org` is deprecated and shutting down, so it must not be used.

| Purpose | Base URL | Free limit |
| --- | --- | --- |
| Route | `https://api.heigit.org/openrouteservice/v2/directions/driving-car` | 2,000 per day, 40 per minute |
| Geocoding | `https://api.heigit.org/pelias/v1` | 1,000 per day, 100 per minute |

**When something fails:** if the address is not found or the route request fails, hide that part of the map. If location permission is denied, show the destination without a route. The Google Maps button still works from the address text in every case.

**Google Maps button:** `Linking.openURL` with the URL format from PRD section 10, with the address passed through `encodeURIComponent`.

## 10. Notifications and realtime

`docs/DB.md` section 7 defines the flow from a database function to Realtime and `send-push`. Managers get notifications through Realtime only, in the web notification center. Technicians get push, plus Realtime while the app is open.

**On the phone:**

- After sign-in, the app asks for permission, gets the token with `getExpoPushTokenAsync`, and calls `register_push_token`.
- Sign-out calls `unregister_push_token` before ending the session.
- The app creates its Android notification channel at startup.
- From SDK 58, foreground notifications display by default unless `setNotificationHandler` says otherwise.
- `send-push` includes `work_order_id` in the message data, so tapping a notification opens that order.

**FCM V1 credentials:**

- `google-services.json` goes in `apps/mobile` and is referenced by `android.googleServicesFile`. Expo documents this file as safe to commit.
- The Firebase service account key is uploaded to EAS with `eas credentials` and must never be committed.

## 11. Time and dates

The whole system uses `Europe/Ljubljana` with weeks starting on Monday (A-17).

- **Always pass the zone.** The server on Render runs in UTC, and browsers and phones can be anywhere, so never format a date or calculate a range without naming the zone.
- **Stored values:** `timestamptz`, set by the server for measured work.
- **Input:** an appointment's date and time are read as Ljubljana time, then sent as `p_scheduled_start` with `p_estimated_minutes`.
- **Ranges:** `time.ts` provides day, week, and month ranges as half-open `[from, to)` values for the read functions (`docs/DB.md` section 8.5). They must handle the 23-hour and 25-hour days when daylight saving time changes.
- **Display:** 24-hour times such as `09:30`, and durations such as `2 h 30 min` (`formatDuration`), with tabular numerals (`docs/Design.md` section 8). The mobile statistics show work hours and average time per order to the second with `formatDurationExact`, for example `1 h 05 min 32 s` (A-74).

**Hermes:** `@date-fns/tz` requires FormatJS polyfills on Hermes. These are the first imports in `app/_layout.tsx`, in this order:

```ts
import '@formatjs/intl-getcanonicallocales/polyfill.js'
import '@formatjs/intl-locale/polyfill.js'
import '@formatjs/intl-pluralrules/polyfill.js'
import '@formatjs/intl-numberformat/polyfill.js'
import '@formatjs/intl-numberformat/locale-data/en.js'
import '@formatjs/intl-datetimeformat/polyfill.js'
import '@formatjs/intl-datetimeformat/locale-data/en.js'
import '@formatjs/intl-datetimeformat/add-golden-tz.js'
```

## 12. Environments, limits, and secrets

### 12.1 One Supabase project

The team uses one hosted Supabase project for development and demos (T-8). Choose an EU region for it, and put the Render service in Render's EU region, Frankfurt, because every page render calls the database.

- **Shared data:** work in progress can change or break data entered by hand, so check the data before a presentation.
- **Backups:** the Free plan has no automatic daily backups, so export the data with the Supabase CLI before a presentation or a risky migration. All other Supabase work stays on the MCP.
- **Migrations:** they run directly on this project after review, which replaces the "local stack first" step in `docs/DB.md` section 13. A migration that drops or rewrites data needs both developers' agreement.
- **Pausing:** the project pauses after one week of inactivity, so open it before a presentation (PRD section 14).

### 12.2 Free plan limits

| Service | Limit | Meaning for Workdeck |
| --- | --- | --- |
| Supabase | 2 active projects, 500 MB database, 1 GB files, 5 GB egress | Resize photos before upload, and create signed URLs only when needed |
| Render Free | 512 MB RAM and 0.1 CPU. The service sleeps after 15 minutes without traffic and takes about a minute to wake. 750 instance hours a month per workspace. Rollback only to the two previous deploys. | Open the app a minute before a demo (section 13.1) |
| EAS Free | 15 Android builds, queue waits that can pass 90 minutes | Use EAS for APKs, and build locally during development |
| openrouteservice | See section 9 | Saved coordinates avoid repeat geocoding |
| OpenFreeMap | No key and no SLA | The Google Maps button remains the fallback |
| Gemini API Free | Per project and per model. Forum reports from December 2025 cite about 20 requests per day for Flash. Prompts may be used to improve Google's products. | A draft costs 3 to 5 requests, so only a few drafts fit in a day. Each of the five fallback models has its own limit (section 7.6). Enter demo data only. Manual entry is the fallback (A-56). |

Any move beyond a demo needs a paid Render instance, which does not sleep, and a new check of the openrouteservice terms.

### 12.3 Configuration and secrets

| Name | Where it lives | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/web/.env.local`, and the `env` block of `.github/workflows/deploy.yml`, because the Docker build writes them into the image. They sit in the file because only the repository owner, the course professor, can set repository variables (section 13.4). | No |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `apps/mobile/.env`, EAS | No |
| `OPENROUTESERVICE_API_KEY` | Edge Function secret | Yes |
| `GOOGLE_GENERATIVE_AI_API_KEY` | `apps/web/.env.local`, Render environment. Never with a `NEXT_PUBLIC_` prefix, and never in the Docker image. | Yes |
| `GEMINI_MODELS` | `apps/web/.env.local`, Render environment. Optional. A comma-separated list of models that replaces the five defaults (section 7.6). | No |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Root `.env.local` only, for `scripts/` | Yes |
| `HOSTNAME=0.0.0.0` | Render environment (section 13.1) | No |
| `PRODUCTION_URL` | The `env` block of `.github/workflows/deploy.yml` | No |
| `RENDER_DEPLOY_HOOK_URL`, the Render service's deploy hook | The deploy job in `.github/workflows/deploy.yml`, because only the repository owner can set Actions secrets. It can only start a deploy of this one service, with an image from this repository's GHCR package. If it leaks, regenerate it under the service's Settings in Render and replace it in the file. | Yes, low impact |
| GitHub token with only `read:packages` | Render registry credential, so Render can pull the private image | Yes |
| `project_url`, `secret_key` | Vault (`docs/DB.md` section 7.4) | Yes |
| Firebase service account key | EAS credentials | Yes |

Edge Functions get `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS`, `SUPABASE_SECRET_KEYS`, and `SUPABASE_JWKS` from the platform. All `.env*` files are ignored by Git.

## 13. Delivery

### 13.1 Web

Render runs the web app's Docker image on a Free web service in Frankfurt (T-13). The service pulls `ghcr.io/<owner>/workdeck-web` from GitHub Container Registry with a registry credential: a GitHub token that has only `read:packages`. Its environment holds `GOOGLE_GENERATIVE_AI_API_KEY`, `GEMINI_MODELS` when used, and `HOSTNAME=0.0.0.0`, because Render requires the server to listen on `0.0.0.0`. Render sets `PORT` itself, and the Next.js server reads it. The health check path is `/login`.

A service that runs an image does not redeploy when a new image appears in the registry. GitHub Actions starts every deployment after a merge to `main` through the service's deploy hook (section 13.4), so a merge deploys whichever developer wrote the commits.

The Free instance sleeps after 15 minutes without traffic and takes about a minute to wake, so open the app before a presentation (PRD section 14).

### 13.2 Mobile

`eas.json` has two profiles, `development` (with `developmentClient: true`) and `preview`. Both use `distribution: internal` and `android.buildType: apk`.

- **Daily work:** `npx expo run:android` builds locally with Android Studio, and costs no EAS builds. JavaScript changes need no rebuild, but a new native package does.
- **APK for sharing:** `eas build -p android --profile preview` from `apps/mobile`. The build page gives the install link.

### 13.3 Working and releasing

Work happens on short-lived branches, merged to `main` through a pull request, with `pnpm typecheck` and `pnpm lint` run locally first. CI runs them again on the pull request, and a pull request with a failed check is not merged (section 13.4).

Release in this order, because both apps depend on the backend: apply migrations and deploy Edge Functions, merge to `main` (which deploys the web app), then build a new APK if the mobile app changed. An installed APK does not update by itself, so backend changes must keep working for the APK already on the phones until the new one is installed.

### 13.4 CI and deployment

Two GitHub Actions workflows live in `.github/workflows/`.

- **`ci.yml`, on every pull request to `main`:** installs with `pnpm install --frozen-lockfile`, then runs `pnpm typecheck`, `pnpm lint`, and `pnpm vitest run` for both apps. A branch rule on `main` requires its check, "Typecheck, lint, tests", to pass before a merge.
- **`deploy.yml`, on every push to `main`:** each job starts only if the one before it passed.
  1. **Checks:** runs `ci.yml` again.
  2. **Docker image:** builds `apps/web/Dockerfile`, starts the image, and confirms that `/login` renders and that `/version.txt` holds this commit. It then pushes the image to `ghcr.io/<owner>/workdeck-web`, tagged `latest` and `sha-<full commit hash>`.
  3. **Deploy to Render:** calls the service's deploy hook with `imgURL` set to this commit's `sha-` tag. Render answers at once and deploys in the background. The job runs in the `production` environment, so each run is listed under Deployments on the repository page.
  4. **Check the live site:** waits up to 10 minutes until `PRODUCTION_URL/version.txt` holds this commit, then confirms that `/login` renders. A deploy that fails on Render never serves the new commit, so this job fails too.

The Dockerfile writes the commit hash, passed as the `GIT_SHA` build argument, to `apps/web/public/version.txt`, which the Next.js server serves as `/version.txt`. A local build without the argument writes `dev`.

Production runs the same image that the workflow started and checked. The Docker build sets `output: "standalone"` in `next.config.ts`, so `next build` writes a self-contained server. The `NEXT_PUBLIC_` values are written into the image at build time, so the `env` block at the top of `deploy.yml` must match `apps/web/.env.local`. `GOOGLE_GENERATIVE_AI_API_KEY` is never in the image: Render passes it as an environment variable. To roll back, redeploy an earlier deploy from the Render dashboard. The Free plan keeps only the two previous ones.

On a branch other than `main`, the "Run workflow" button for `deploy.yml` builds and checks the image without pushing or deploying. Use it to test a change to the Dockerfile before a merge.

## 14. Verification

`Claude.md` defines verification. How it applies here:

- **Server Actions** read cookies, so `scripts/verify.ts` signs in as a real user and calls the same RPC or Edge Function that the action calls.
- **Unit tests** fit the pure logic in `time.ts`, such as week ranges across a daylight saving change and duration formatting. SQL rules are checked through real rows.
- **Screens and devices** are manual QA items: push, map, camera, signature, and offline behavior.

## 15. Decisions and open checks

### 15.1 Technical decisions

| ID | Topic | Decision |
| --- | --- | --- |
| T-1 | Monorepo | pnpm workspaces, without Turborepo. |
| T-2 | Shared code | No shared package. Each app keeps its own copies (section 5.3). |
| T-3 | Web data | Server Components read, Server Actions write, and Broadcast triggers `router.refresh()`. |
| T-4 | Mobile data | TanStack Query. |
| T-5 | Web calendar | A custom timeline from CSS grid, `date-fns` and `@date-fns/tz`, with `@dnd-kit/core` for drag and drop (section 7.5). Changed on 2026-11-27 from `react-big-calendar`, which shows technicians as columns and cannot produce the prototype's rows. |
| T-6 | Mobile calendar and chart | A custom weekly view, and `react-native-gifted-charts`. |
| T-7 | Photo source | Camera and gallery. The PRD did not settle this, so it is a new product decision to add to PRD section 13. |
| T-8 | Environments | One hosted Supabase project. |
| T-9 | Plans | Free plans: Supabase Free, Render Free, and EAS Free. Render Free replaced Vercel Hobby on 2026-12-15 (T-13). |
| T-10 | Backend ownership | Shared. The feature's builder writes the migration, and the other developer reviews it. |
| T-11 | Vercel and the private repository | Replaced by T-13 on 2026-12-15. The repository stays private. Render deploys through GitHub Actions, so a commit's author no longer matters for a deployment. |
| T-12 | AI drafting | Vercel AI SDK with Gemini, in a Server Action without streaming. The agent's tools only read, and a pure function checks its answer (section 7.6). |
| T-13 | Hosting, CI, and deployment | Render instead of Vercel, because Vercel cannot run a Docker image. GitHub Actions checks every pull request. After a merge it builds a Docker image, pushes it to GHCR, and deploys that image to Render through the service's deploy hook, which sits in `deploy.yml` because the professor owns the repository (sections 12.3, 13.1, and 13.4). Decided on 2026-12-15. |

### 15.2 Open checks

These need a real project or device.

| Check | When | If it fails |
| --- | --- | --- |
| NativeWind 4.2.7 and React Native Reusables work on Expo SDK 58. NativeWind's docs stop at SDK 57. | Mobile setup, with `npx expo-doctor` and a build | Start on SDK 57 |
| TypeScript 6.0.3 passes in both scaffolds | Repository setup | Use the newest 6.0.x version that passes |
| `admin.createUser` works with sign-ups disabled. On 2026-11-08 `create-company` and `create-account` created users; that sign-ups are off in the dashboard was not checked. | First setup | Review the Auth settings |
| `apply_migration` version matches the migration file name | First migration | Rename files to the recorded version |
| The real project behaves like the verified SQL (`docs/DB.md` section 13) | First migration | Fix through a new migration |
| Private Broadcast channels connect without `supabase.realtime.setAuth()` | First subscription | Call `setAuth()` before `subscribe` |
| `verify_jwt = false` applies to `send-push` when deployed through the MCP, and the Vault key is the one named `default` | First push | Correct the function setting or the Vault secret |
| The deploy job's `environment: production` works for this private repository on the organization's plan. GitHub offers environments in private repositories only on some plans. | First run of `deploy.yml` with the deploy hook | Remove the `environment` key from the deploy job |
| The web app binds to `0.0.0.0` on Render and fits in 512 MB RAM | First deployment | Check `HOSTNAME` in the Render environment, or move to a paid instance |
| `pnpm install --frozen-lockfile` passes on the Linux runner with the current `allowBuilds` list, and the Docker image builds with `--filter web` | First CI run, and the first run of `deploy.yml` | Approve the build in `pnpm-workspace.yaml`, or install without the filter |
| `@date-fns/tz` 1.5 still needs these polyfills on the current Hermes. The list comes from the 1.3.1 README. | First mobile date screen | Adjust the import list |
| Inter displays č, ć, š, ž, and đ on Android | First mobile screen | Load a font file that includes Latin Extended |
| MapLibre 11 with OpenFreeMap on Android | Before the map feature | Replace the tile source, or use an earlier MapLibre version |
| openrouteservice exact paths, GeoJSON format, and how the key is passed | Before `order-route` | Follow the current API docs |
| openrouteservice commercial terms. The plans page does not show which plan "Commercial use not allowed" covers. | Before any commercial use | Choose another provider or plan |
| Accuracy for real local addresses (PRD section 14) | Before the map feature | Refine the geocoding request |
| The period of the 15 EAS Android builds. The pricing page does not state it. | First EAS build | Build less often |
| Which Flash models the free tier offers, and their current daily limits. Results on 2026-11-27 with a new free key: `gemini-2.5-flash` is closed to new users. Every Flash model (`gemini-flash-latest`, 3.5 to 3.8) returned 503 "high demand", even for a one-word prompt. `gemini-flash-lite-latest` answered in under a second, and drafted correctly in 3 to 7 s. Results on 2026-12-14: `gemini-2.5-flash` and `gemini-2.5-flash-lite` return 404. `gemini-3.5-flash`, 3.7 and 3.8 returned 503 or answered after 26 s, and `gemini-flash-latest` did not answer within 40 s. `gemini-3.5-flash-lite` (0.5 s), `gemini-3.6-flash` (1.3 s), `gemini-3-flash-preview` (0.9 s), and `gemini-3.1-flash-lite` (3.7 s) answered. The `-latest` aliases do not say which model they point to, so the fallback list names fixed models. | Before a demo, in AI Studio | Reorder `GEMINI_MODELS` so the models that answer come first |
| A draft finishes in an acceptable time on the Render Free instance (0.1 CPU) | First deployment with AI drafting | Move to a paid instance |

### 15.3 Sources

Checked on 2026-11-07, along with current package data from the npm registry.

- **Expo:** [SDK 58 changelog](https://expo.dev/changelog/sdk-58.md), [monorepos](https://docs.expo.dev/guides/monorepos/), [FCM credentials](https://docs.expo.dev/push-notifications/fcm-credentials/), [APK builds](https://docs.expo.dev/build-reference/apk/), [pricing](https://expo.dev/pricing)
- **Next.js:** [November 2026 security release](https://nextjs.org/blog/november-2026-security-release.md)
- **Supabase:** [Next.js server-side Auth](https://supabase.com/docs/guides/auth/server-side/nextjs), [Expo tutorial](https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native.md), [Edge Function Auth](https://supabase.com/docs/guides/functions/auth), [MCP](https://supabase.com/docs/guides/getting-started/mcp), [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization), [backups](https://supabase.com/docs/guides/platform/backups), [pricing](https://supabase.com/pricing)
- **Render** (checked 2026-12-15): [Free instances](https://render.com/docs/free), [deploying an image](https://render.com/docs/deploying-an-image), [deploy hooks](https://render.com/docs/deploy-hooks), [CLI](https://render.com/docs/cli), [web services and ports](https://render.com/docs/web-services), [API keys](https://render.com/docs/api-keys)
- **Maps:** [openrouteservice host deprecation](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912), [old host shutdown notice](https://ask.openrouteservice.org/t/new-web-client-shutting-down-old-clients/8072), [openrouteservice plans](https://openrouteservice.org/plans/), [MapLibre React Native with Expo](https://maplibre.org/maplibre-react-native/docs/setup/expo), [OpenFreeMap quick start](https://openfreemap.org/quick_start/)
- **AI:** the AI SDK docs shipped in `node_modules/ai/docs` (version 7.0.183, checked 2026-11-27), [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- **Libraries:** [NativeWind installation](https://www.nativewind.dev/docs/getting-started/installation), [React Native Reusables](https://github.com/founded-labs/react-native-reusables), [`@dnd-kit/core`](https://docs.dndkit.com/), [`@date-fns/tz` README](https://app.unpkg.com/@date-fns/tz@1.3.1/files/README.md)
