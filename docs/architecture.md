# Architecture

Workdeck has two applications on one Supabase backend. The web app serves the system administrator and managers, and the Android app serves technicians. Both apps and the AI agent use the same HTTP API, described in [`decisions/0001-stack.md`](decisions/0001-stack.md) and [`api/openapi.yaml`](api/openapi.yaml). More detail is in [`Tech.md`](Tech.md) and [`db.md`](db.md).

## Components

```mermaid
flowchart LR
  subgraph clients["Clients"]
    browser["Browser<br/>administrator and managers"]
    mobile["Android app (Expo APK)<br/>technicians"]
  end

  subgraph render["Render (Docker image)"]
    web["Web app (Next.js)<br/>Server Components read<br/>Server Actions write"]
    agent["AI order drafting<br/>(agent in a Server Action)"]
  end

  subgraph supabase["Supabase"]
    auth["Auth<br/>/auth/v1"]
    rest["Data API (PostgREST)<br/>/rest/v1: table reads, RPC"]
    edge["Edge Functions<br/>/functions/v1"]
    storage["Storage<br/>/storage/v1"]
    realtime["Realtime<br/>private channels"]
    db[("PostgreSQL<br/>RLS + rule functions")]
  end

  gemini["Google Gemini"]
  gmaps["Google Maps app"]
  push["Expo Push + FCM"]
  ors["openrouteservice"]
  tiles["OpenFreeMap tiles"]

  browser -->|"HTTPS, session cookie"| web
  web -->|"HTTPS + user JWT"| auth
  web -->|"HTTPS + user JWT"| rest
  web -->|"HTTPS + user JWT"| edge
  web -->|"signed URLs"| storage
  web --> agent
  agent -->|"read-only tools, manager's JWT"| rest
  agent -->|"prompt"| gemini

  mobile -->|"HTTPS + user JWT"| auth
  mobile -->|"HTTPS + user JWT"| rest
  mobile -->|"HTTPS + user JWT"| edge
  mobile -->|"upload, signed URLs"| storage
  mobile -->|"route link"| gmaps

  rest --> db
  edge --> db
  storage --> db
  db --> realtime

  realtime -->|"WebSocket: live order updates<br/>and notifications"| browser
  realtime -->|"WebSocket: notifications<br/>while the app is open"| mobile
  edge -.->|"planned: send-push"| push
  push -.-> mobile
  edge -.->|"planned: order-route"| ors
  mobile -.->|"planned: in-app map"| tiles
```

Dashed lines are planned and not part of the first version: push notifications on the phone, and an in-app map with a route. They are the Should and Could stories in [`proposal.md`](proposal.md). Update this diagram as the system evolves.

| Component | Built with | Used by |
| --- | --- | --- |
| Web app | Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, as a Docker image on Render | System administrator and managers |
| Android app | React Native with Expo, React Native Reusables, NativeWind, TanStack Query | Technicians |
| AI order drafting | Vercel AI SDK with Google Gemini, inside the web app's server | Managers, from the Create work order form |
| Data API | Supabase PostgREST | Both apps and the agent |
| Edge Functions | Deno on Supabase, `@supabase/server` | Both apps, for privileged actions |
| Realtime | Supabase Realtime, private Broadcast channels | Manager pages, which refresh when an order of the company changes, the web notification center (MGR-17), and the technician's notification list while the app is open |
| Database | PostgreSQL 17 on Supabase | Everything above |

## Layers (backend)

The backend has no application server of its own. The layers are inside Supabase:

1. **Presentation (the API).**
   - PostgREST serves `GET /rest/v1/<table>` for reads and `POST /rest/v1/rpc/<function>` for writes and reports.
   - Edge Functions in `supabase/functions/` serve the privileged actions.
   - Storage serves the photo and signature files.
2. **Business logic.**
   - Each write is a pair of functions. `public.<name>` is a thin `security invoker` wrapper that the API can reach. `private.<name>` is the `security definer` function that holds the rules.
   - The `private` schema is never exposed through the API.
   - Shared rules are single functions, such as `private.refresh_order_status` for the status and `private.personal_work_seconds` for work time.
   - Edge Functions hold the steps that need the Auth Admin API, such as creating a user, then call service-only SQL functions.
3. **Data access.**
   - Tables in `public`, with Row Level Security and one `SELECT` policy each.
   - Clients have `SELECT` only.
   - Composite foreign keys keep each company's rows together.

Inside the apps:

- **Web.** Server Components read through table selects and read functions. Server Actions write, always in the same order:
  1. Check the role.
  2. Validate the input with Zod.
  3. Call the RPC or Edge Function.
  4. Map the error code to an English message.
  5. Revalidate the page.
- **Mobile.** TanStack Query owns all server data. Queries read, and mutations call an RPC, then reload the related queries. There are no optimistic updates, because the server decides the rules.

Main modules:

| Path | Content |
| --- | --- |
| `apps/web` | Next.js app with the `(auth)`, `(admin)`, and `(manager)` route groups, and `src/lib/ai/` for the agent |
| `apps/mobile` | Expo app with `app/` routes and `src/features/` per screen |
| `supabase/migrations` | Versioned SQL: tables, RLS policies, functions, Storage and Realtime rules |
| `supabase/functions` | Edge Functions, with common code in `_shared/` |
| `scripts/create-first-admin.ts` | One-off script that creates the first system administrator |

## Authentication & authorization

**Signing in.**

- Users sign in with email and password through Supabase Auth.
- Public sign-up is turned off. Accounts are created only by the `create-company` and `create-account` Edge Functions, with a temporary password.
- `must_change_password` sends the user to a password change screen first. Until they change it, the database gives them no data except their own profile.

**The token.**

- Supabase Auth returns a short-lived access token (a JWT) and a refresh token.
- Every API call sends the publishable key in `apikey` and the access token in `Authorization: Bearer`.
- **Web:** the session lives in HTTP-only cookies through `@supabase/ssr`, and `proxy.ts` refreshes it on each request. The browser never calls Supabase with the secret key, and the web app holds only the publishable key.
- **Mobile:** the session is encrypted and stored on the phone (`LargeSecureStore`: AES key in SecureStore, data in AsyncStorage). It refreshes while the app is open.

**Roles.**

- There are three roles: `system_admin`, `manager`, and `technician`.
- The role is read from the `profiles` table on every request, not from the token. So deactivating a user, or resetting their password, takes effect on their next request.

**Where the checks happen:**

| Layer | Check |
| --- | --- |
| Row Level Security | Every table read is filtered by company, role, and, for technicians, assignment |
| Write functions | Identity from `auth.uid()`. The function checks role, company, and the order's state, then raises a code such as `not_authorized` or `invalid_order_state`. |
| Edge Functions | Verify the JWT. The verified user ID becomes `p_actor_id`, and service-only SQL checks that this actor may manage the target. |
| Storage policies | A file path starts with `{company_id}/{work_order_id}/`. Reading needs access to that order. Uploading needs an open order assigned to the caller, and at most 3 photos. |
| Realtime policies | A user can join only their own notification channel, and managers only their company's order channel |
| Apps | Send each role to its own area and hide actions that are not allowed. This is for the user's convenience, not security. |

What each role can read:

| Data | System administrator | Manager | Technician |
| --- | --- | --- | --- |
| Companies | All | Own company | Own company |
| Profiles | Administrators and managers | Own company | Own profile |
| Work orders, checklist, photos, signature | None | Own company | Assigned orders |
| Technician rows on an order | None | Own company | Own row |
| Decline requests, breaks | None | Own company | Own rows |
| Notifications, push tokens | Own | Own | Own |
| Activity log | All | None | None |

**The agent.** AI order drafting runs in a Server Action with the signed-in manager's session. Its tools call the Data API with the manager's own token, so RLS limits it to that company. It cannot write. The order is saved only by the manager's **Create order** click.

## Deployment

| Part | Where it runs | How it is deployed |
| --- | --- | --- |
| Web app | Render Free web service in Frankfurt, running the Docker image from `apps/web/Dockerfile` | A merge to `main` runs `deploy.yml`. It builds and checks the image, pushes it to GitHub Container Registry, and starts the deploy through Render's deploy hook, then checks the live site (`Tech.md` sections 13.1 and 13.4). |
| Android app | Technicians' phones | `eas build -p android --profile preview` builds an APK, and EAS gives an install link. An installed APK does not update by itself. |
| Database | One hosted Supabase project, used for development and demos | Migration files in `supabase/migrations/` are reviewed by the other developer, then applied through the Supabase MCP (`apply_migration`). After each migration, the security and performance advisors are run. |
| Edge Functions | Supabase | Deployed through the Supabase MCP. Secrets are set as Edge Function secrets. |

**Checks.** Before every pull request, `pnpm typecheck` and `pnpm lint` run locally and must pass. GitHub Actions then runs two workflows in `.github/workflows/`:

- **`ci.yml`, on every pull request to `main`:** `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, and `pnpm vitest run`. A branch rule on `main` requires this check to pass before a merge.
- **`deploy.yml`, on every merge to `main`:** runs the checks again, builds the Docker image, starts it and opens `/login`, pushes it to GHCR tagged `latest` and `sha-<commit>`, calls Render's deploy hook with that exact image, then waits until the live site's `/version.txt` holds the commit. Each job starts only when the one before it has passed.

There is no E2E suite. This is a team rule (see `Claude.md`).

**Release order.** Both apps depend on the backend, so a release goes in this order:

```mermaid
flowchart LR
  mig["Apply migrations<br/>(Supabase MCP)"] --> fn["Deploy Edge Functions<br/>(Supabase MCP)"]
  fn --> pr["Pull request<br/>CI green, merged to main"]
  pr --> deploy["deploy.yml builds the image<br/>and Render deploys it"]
  deploy --> apk["EAS builds a new APK<br/>if the mobile app changed"]
```

Backend changes must keep working for the APK already on the phones, until the new one is installed.

**Secrets and configuration:**

| Name | Where it lives | Secret |
| --- | --- | --- |
| Supabase URL and publishable key | `apps/web/.env.local` and the `env` block of `deploy.yml`, because the Docker build writes them into the image. `apps/mobile/.env` and EAS. | No |
| `GOOGLE_GENERATIVE_AI_API_KEY` (Gemini) | `apps/web/.env.local` and the Render environment, server only, never in the Docker image | Yes |
| `GEMINI_MODELS` (optional) | `apps/web/.env.local` and the Render environment | No |
| Supabase secret key | Edge Functions (from the platform), the root `.env.local` for `scripts/`, and Vault for the push trigger | Yes |
| Render deploy hook | The deploy job in `deploy.yml`. It can only deploy this one service with an image from this repository. | Yes, low impact |
| GitHub token with only `read:packages` | Render's registry credential, to pull the image from GHCR | Yes |
| `OPENROUTESERVICE_API_KEY` (planned) | Edge Function secret | Yes |
| Firebase service account key (planned) | EAS credentials | Yes |

All `.env*` files are ignored by Git, and no secret is ever committed.

**Logs.** Render service logs for the web app and the agent. GitHub Actions run logs for CI and deployments. Supabase logs for the API, Postgres, Auth, and Edge Functions. The agent logs only what went wrong, never the manager's description. Edge Functions never log request bodies, so no password reaches a log.
