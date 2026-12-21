# Workdeck

Workdeck is a multi-company SaaS platform that lets service companies assign, schedule, and supervise the work of their field technicians. A typical customer is a company that installs and services air conditioners, where a manager runs a team of technicians.

The product requirements are defined in [docs/PRD.md](docs/PRD.md).

## Live demo

| **App** | **Link** |
| --- | --- |
| Web app for system administrators and managers | <https://workdeck-web-latest.onrender.com> |

- The web app runs on Render's free plan. After 15 minutes without traffic the service sleeps, so the first request can take about a minute while it wakes up.
- The demo contains invented companies only.
- Sign-in details are not public. To try the app, contact one of the authors through their GitHub profile below.

## Authors

| **Name** | **GitHub** | **Main responsibilities** |
| --- | --- | --- |
| Esad Tabakovic | @EssConcept |  |
| Amil Tabakovic | @amil-tabakovic |  |

## Stack

| **Part** | **Technology** |
| --- | --- |
| Web | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| Mobile | React Native, Expo, React Native Reusables, NativeWind, TanStack Query |
| Backend | Supabase: PostgreSQL, Auth, Storage, Realtime, Edge Functions |
| Data access | `supabase-js` in both apps, with permissions enforced by Row Level Security |
| AI | Google Gemini through the Vercel AI SDK, called from the web server only |
| Web hosting | Render, running a Docker image from GitHub Container Registry |
| CI/CD | GitHub Actions |
| Mobile delivery | Android APK built with EAS |
| Directions | Google Maps URLs |

## User roles

| **Role** | **Application** | **Created by** | **Purpose** |
| --- | --- | --- | --- |
| System administrator | Web | One-off setup script | Manages companies and their managers |
| Manager | Web | System administrator | Assigns and supervises work |
| Technician | Android | Manager | Carries out work orders |

Each account has exactly one role. Managers and technicians belong to exactly one company and can never see another company's data.

## User flow

1. The system administrator creates a company and its first manager.
2. The manager adds technicians, then creates a work order with the client details, appointment, priority, category, checklist, and assigned technicians. The manager can fill in the form by hand or describe the job and let AI draft the order.
3. Each assigned technician gets an in-app notification, reviews the order, and accepts it or declines it with a reason. The manager approves or rejects each decline request.
4. After accepting, the technician can open the route to the client's address in Google Maps. When all technicians have accepted, the order becomes `Scheduled` and work can start.
5. Each technician presses Start and Finish for their own work. During the work, technicians tick checklist items, add up to 3 photos per order, add their own comments, and capture the client's signature or give a reason why there is none.
6. The order becomes `Completed` once all technicians have finished and a signature or no-signature reason exists. Once the appointment start has passed, a manager can also finish work on a technician's behalf.
7. The manager follows the work through the dashboard, workload view, calendar, order details, and live notification center.

## Scope

The first version includes:

- Company and user management
- Work orders with client details stored on each order
- AI drafting of a work order from the manager's description, with suggested technicians and an appointment. Nothing is saved until the manager confirms it.
- Confirmation, field execution, photos, and client signature
- Manager dashboard, workload view, and calendar
- Technician calendar and statistics
- Driving directions through Google Maps
- Live notifications in the Android app while it is open, and a live notification center on the web

Planned but not in this version:

- Push notifications on the phone (Expo Push with Firebase Cloud Messaging)
- An in-app map with a route (MapLibre, OpenFreeMap tiles, openrouteservice)

## Architecture

Workdeck has two apps on one Supabase backend. The web app serves system administrators and managers. The Android app serves technicians. There is no separate application server: the business rules live in the database and in Edge Functions.

```mermaid
flowchart LR
  subgraph clients["Clients"]
    browser["Browser<br/>administrators and managers"]
    mobile["Android app (Expo APK)<br/>technicians"]
  end

  subgraph render["Render"]
    web["Web app (Next.js)<br/>Server Components read<br/>Server Actions write"]
    agent["AI order drafting<br/>read-only agent"]
  end

  subgraph supabase["Supabase"]
    auth["Auth"]
    rest["Data API<br/>table reads and RPC"]
    edge["Edge Functions<br/>privileged actions"]
    storage["Storage<br/>photos and signatures"]
    realtime["Realtime<br/>private channels"]
    db[("PostgreSQL<br/>RLS and rule functions")]
  end

  gemini["Google Gemini"]
  gmaps["Google Maps app"]

  browser -->|"session cookie"| web
  web --> auth
  web --> rest
  web --> edge
  web --> storage
  web --> agent
  agent -->|"manager's own token"| rest
  agent -->|"prompt"| gemini

  mobile --> auth
  mobile --> rest
  mobile --> edge
  mobile -->|"upload"| storage
  mobile -->|"route link"| gmaps

  rest --> db
  edge --> db
  storage --> db
  db --> realtime
  realtime -->|"live updates"| browser
  realtime -->|"live updates"| mobile
```

- **Web:** Server Components read data. Server Actions write in a fixed order: check the role, validate the input with Zod, call an RPC or an Edge Function, map the error code to a message, then revalidate the page.
- **Mobile:** TanStack Query owns all server data. Mutations call an RPC and then reload the related queries. There are no optimistic updates, because the server decides the rules.
- **AI agent:** it runs inside a Server Action with the signed-in manager's session, so Row Level Security limits it to that manager's company. Its tools only read. Code then checks the agent's answer: unknown technicians are dropped, and a contact number that is not in the description is removed. If one Gemini model is busy or over its limit, the next one is tried.

More detail is in [docs/architecture.md](docs/architecture.md).

## Backend

The backend lives in [supabase/](supabase/).

- **Migrations:** 23 versioned SQL files in [supabase/migrations/](supabase/migrations/) define tables, RLS policies, functions, triggers, and the Storage and Realtime rules. No schema change is made outside a migration.
- **Row Level Security:** every table has RLS and an explicit policy. Reads are filtered by company, by role, and, for technicians, by assignment. Clients can only `SELECT`.
- **Writes:** each write is a pair of functions. A thin `public` wrapper is reachable through the API. A `security definer` function in the `private` schema holds the rules and checks the role, the company, and the order's state.
- **Storage:** the `order-photos` and `order-signatures` buckets use the path `{company_id}/{work_order_id}/`. A technician can upload only to an open order assigned to them, and at most 3 photos.
- **Realtime:** private Broadcast channels. A user can join only their own notification channel, and managers only their company's order channel.
- **API:** the HTTP API that both apps and the AI agent use is described in [docs/api/openapi.yaml](docs/api/openapi.yaml).

Edge Functions in [supabase/functions/](supabase/functions/), with shared code in `_shared/`, handle the actions that need the Auth Admin API:

| **Function** | **Purpose** |
| --- | --- |
| `create-company` | Creates a company with up to 3 managers in one step. If any step fails, nothing is left behind. |
| `create-account` | The administrator adds a manager, or a manager adds a technician |
| `reset-password` | Gives a manager or a technician a new temporary password |
| `change-password` | Sets a new password at the first sign-in with a temporary one |
| `change-own-password` | Changes a user's own password from profile settings |
| `change-email` | Changes a user's own email after the current password is confirmed |
| `deactivate-account` | Deactivates a manager or a technician and blocks data access at once |
| `delete-company` | Permanently deletes a company with its files, data, and users |

## CI/CD

Two GitHub Actions workflows live in [.github/workflows/](.github/workflows/).

```mermaid
flowchart LR
  pr["Pull request to main"] --> ci["CI<br/>typecheck, lint, unit tests"]
  ci -->|"green check required"| merge["Merge to main"]
  merge --> checks["Checks again"]
  checks --> docker["Build the Docker image<br/>start it and open /login"]
  docker --> ghcr["Push to GHCR<br/>tagged latest and sha-commit"]
  ghcr --> deploy["Render deploy hook<br/>deploys that exact image"]
  deploy --> verify["Check the live site<br/>/version.txt matches the commit"]
```

- **`ci.yml`** runs on every pull request to `main`: `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, and `pnpm vitest run`. A branch rule on `main` blocks the merge until this check passes.
- **`deploy.yml`** runs on every merge to `main`. Each job starts only when the one before it has passed. Production runs the same image that the workflow started and checked. The last job waits until the live site serves the new commit, so a failed deploy turns the run red.
- **Backend and mobile:** migrations and Edge Functions are applied before the web app is merged, because both apps depend on them. A new APK is built with EAS only when the mobile app changes.

## Getting started

### Prerequisites

- Node.js 24 and pnpm (the version is pinned in `packageManager` in [package.json](package.json))
- A Supabase project
- A Google AI Studio API key for AI order drafting
- Android Studio for local Android builds, and the EAS CLI to build an APK

### 1. Install

```bash
pnpm install
```

### 2. Environment variables

Create these files. Every `.env*` file is ignored by Git, so no value is ever committed.

```dotenv
# .env.local (repository root, used only by scripts/)
SUPABASE_URL=
SUPABASE_SECRET_KEY=
ADMIN_EMAIL=
ADMIN_PASSWORD=
```

```dotenv
# apps/web/.env.local
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
GOOGLE_GENERATIVE_AI_API_KEY=
# Optional: a comma-separated list of Gemini model ids that replaces the default list
GEMINI_MODELS=
```

```dotenv
# apps/mobile/.env
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

`GOOGLE_GENERATIVE_AI_API_KEY` and `SUPABASE_SECRET_KEY` are secrets. Never give them a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` prefix.

### 3. Backend

Apply the migrations in [supabase/migrations/](supabase/migrations/) to your Supabase project in order, and deploy the Edge Functions in [supabase/functions/](supabase/functions/). With the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
supabase functions deploy
```

Then create the first system administrator from the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values:

```bash
pnpm tsx --env-file=.env.local scripts/create-first-admin.ts
```

### 4. Run the apps

```bash
# Web app at http://localhost:3000
pnpm dev

# Android app: build and install a development build, then start Metro
cd apps/mobile
npx expo run:android
pnpm start
```

To build an installable APK, run `eas build -p android --profile preview` from `apps/mobile`.

### 5. Checks

```bash
pnpm typecheck
pnpm lint
pnpm vitest run
```

## How it was built

Workdeck was built with an agentic engineering workflow. We wrote the specifications, the rules, and the checks. Claude Code, Anthropic's coding agent, implemented the work inside them, and we reviewed, verified, and merged every change ourselves. The point of the workflow is that the agent's output is never trusted because it looks right. It is accepted only after evidence and a human check.

### 1. Documents as the source of truth

Before any code, the product and the system were written down:

- [docs/PRD.md](docs/PRD.md): requirements as numbered user stories, acceptance criteria, and a log of confirmed decisions
- [docs/Tech.md](docs/Tech.md), [docs/db.md](docs/db.md), and [docs/design.md](docs/design.md): architecture, database schema and access rules, and UI rules
- [docs/decisions/](docs/decisions/): architecture decision records

The agent reads the relevant document before it changes anything. If a requirement is missing, it must stop and ask instead of inventing one.

### 2. Rules for the agent

[Claude.md](Claude.md) holds the project rules that the agent follows in every session:

- No new library, pattern, or table unless `Tech.md` and `db.md` allow it.
- All database work goes through the Supabase MCP server, as versioned migrations, never as ad-hoc SQL.
- Every new table enables Row Level Security and declares its policy in the same migration. A table without a policy is not done.
- Reuse the existing shadcn/ui components and design tokens before creating new ones.
- The agent reads only the open task files, never finished ones, to keep its context focused.

### 3. One task, one lifecycle

Every feature is a bounded specification in `apps/web/tasks/` or `apps/mobile/tasks/`: 14 for the web app and 8 for the mobile app. The file's suffix is its status, so the state of the work is visible in the file tree.

```mermaid
stateDiagram-v2
  [*] --> TODO: plan accepted
  TODO --> REWORK: review finds a defect
  REWORK --> TODO: findings fixed
  TODO --> QA: review passes
  QA --> REWORK: manual QA finds a defect
  QA --> DONE: manual QA passes
  DONE --> [*]
```

1. **Plan.** The agent asks about 10 questions to reach a shared understanding of the feature. It then writes a specification with the included and excluded behavior, acceptance criteria, the relevant architecture and design decisions, implementation steps, and prerequisite work. The plan is presented and approved before any code, then saved as `NNN-NAME.TODO.md`.
2. **Implement.** The agent records the starting Git revision and keeps the work inside the task. If the code reveals a product decision or an architectural conflict, it explains the conflict instead of quietly changing the agreement.
3. **Review.** A separate pass that does not edit the code. It gives one verdict per acceptance criterion:
   - `PASS`, with named evidence: check output, a real database query result, or a unit test run. Reading the code is not evidence.
   - `MANUAL`, with exact steps for a human.
   - `FAIL`, with severity, evidence, and reproduction steps.
   - `NOT VERIFIED`, with the reason.

   Any `FAIL` sends the task to `REWORK`. Otherwise it moves to `QA`.
4. **Rework.** The agent fixes only the review findings, re-verifies them, and sends the task back to review.
5. **Manual QA.** We click through the numbered QA steps on camera. If all pass, the task is `DONE`. If something breaks, it goes back to `REWORK`.

### 4. Verification over trust

Every task ends with a fixed report: what changed, the files, the checks with their actual output, a manual QA checklist, known limitations, and what could not be verified. The checks are:

- **Static checks:** `pnpm typecheck` and `pnpm lint` pass clean, and their real output is pasted into the report.
- **Live evidence:** after a database change, the agent queries the database through the Supabase MCP and shows the real rows. For a Server Action, it writes a throwaway `scripts/verify.ts` that signs in as a real user and calls the same RPC, runs it, and deletes it.
- **Unit tests, only for pure logic:** date ranges across daylight saving changes, access checks, temporary passwords, and the AI proposal's sanitizing and model fallback. Every check must finish in seconds, and there is deliberately no E2E suite.
- **Manual QA:** anything that only a human can confirm, such as the camera, the signature, or how a screen looks, is a manual QA item, never a pass.

### 5. Humans in the loop

- Work happens on short-lived branches and reaches `main` only through a reviewed pull request with green CI.
- Decisions made while planning are recorded in the PRD's decision log and in decision records, so the next session starts from the same agreement.
- A migration that drops or rewrites data needs both developers' agreement.
- The product's own AI feature follows the same principle: the agent only proposes, code checks its answer, and the manager decides.

## Repository structure

```text
workdeck/
├── .github/workflows/   # CI on pull requests, CD to Render after a merge
├── apps/
│   ├── web/             # Next.js app, its Dockerfile, and its feature specifications in tasks/
│   └── mobile/          # Expo app and its feature specifications in tasks/
├── docs/                # Product, technical, database, API, and design documentation
├── scripts/             # One-off scripts, such as creating the first system administrator
├── supabase/
│   ├── migrations/      # Versioned SQL: tables, RLS policies, functions, Storage and Realtime rules
│   └── functions/       # Edge Functions, with shared code in _shared/
├── Claude.md            # Project rules for AI coding agents
└── README.md
```

## Documentation

| **Document** | **Content** |
| --- | --- |
| [docs/PRD.md](docs/PRD.md) | Product requirements, scope, confirmed decisions, and statement of work |
| [docs/proposal.md](docs/proposal.md) | Project proposal: the problem, the users, and the planned stories |
| [docs/architecture.md](docs/architecture.md) | Components, backend layers, authentication and authorization |
| [docs/Tech.md](docs/Tech.md) | Technical design and implementation notes |
| [docs/db.md](docs/db.md) | Database schema and access rules |
| [docs/api/openapi.yaml](docs/api/openapi.yaml) | OpenAPI description of the HTTP API used by both apps and the AI agent |
| [docs/decisions/](docs/decisions/) | Architecture decision records |
| [docs/design.md](docs/design.md) | Design system and visual guidelines |
| [Claude.md](Claude.md) | Project rules for AI coding agents |
