# 0001. Supabase as the backend, and its HTTP API as the Workdeck REST API

- **Status:** accepted
- **Date:** 2026-11-29
- **Deciders:** Esad Tabakovic, Amil Tabakovic

## Context

Workdeck lets service companies assign and supervise the work of their field technicians. It has two applications on one backend:

- **Web app (Next.js):** used by the system administrator and managers.
- **Android app (Expo):** used by technicians.

Things that shaped the decision:

- **Three roles, many companies.** A company must never see another company's data, even through a direct API call (PRD AC-1). A technician sees only the orders assigned to them (AC-2).
- **The same rules in two apps.** The order status rules (PRD section 6.4) must behave the same on the web and on the phone.
- **Two developers.** One works on the web app and one on the mobile app. Both write TypeScript and React.
- **Free plans and no email provider.** The project is a demo. No flow may depend on sending email (PRD section 5).
- **The course model.** The course wants one REST API, documented as an OpenAPI contract, with authorization checked on the server. The web app, the mobile app, and the AI agent should all use it.

## Options considered

1. **Option A: our own REST backend** (for example Node.js with Express, or .NET), between the apps and PostgreSQL.
   - Pros: closest to the course model. We choose every URL and error format. Business logic is in a normal programming language.
   - Cons: a third application to build, host, secure, and keep running, next to two apps, with two people. Sign-in, file uploads, and live updates would each need their own work. Weeks of work before the first screen.
2. **Option B: Next.js Route Handlers as a REST layer** (`apps/web/src/app/api/...`) in front of Supabase.
   - Pros: clean REST URLs inside the repository we already have. No extra hosting.
   - Cons: the mobile app would either have to stop using `supabase-js`, or there would be two APIs to keep in step. The API would depend on the web app's deployment. Authorization would still have to be enforced in the database to meet AC-1, so the checks would exist twice.
3. **Option C: Supabase, using its HTTP API as our REST API.** PostgREST (the Data API) serves tables and database functions over HTTPS. Edge Functions handle actions that need extra rights. Storage serves files.
   - Pros: sign-in, files, live updates, and server functions come in one service. Authorization runs inside PostgreSQL, so it holds for every caller: the web app, the phone, the agent, or someone calling the API by hand. One set of rules for both apps.
   - Cons: PostgREST decides the shape of the URLs. Error bodies are not in RFC 9457 `problem+json` format. Business rules are written in PL/pgSQL. Leaving Supabase later would be expensive.

## Decision

We chose **option C, Supabase, and we design and document its HTTP API as the Workdeck REST API**. It gives us server-side authorization for every client, and it is the only option that two people can build alongside two apps.

### The API we design

The API has four parts. All of them use HTTPS. Every call carries the project's publishable key in the `apikey` header and the user's access token in `Authorization: Bearer <JWT>`.

| Part | Paths | What it does | Who checks access |
| --- | --- | --- | --- |
| Auth | `/auth/v1/token` | Signs in with email and password and returns the access token (a JWT) | Supabase Auth. Sign-up is turned off, so only accounts we create can sign in. |
| Reads | `GET /rest/v1/<table>` | Reads table rows with filters, sorting, and paging | Row Level Security (RLS) on every table: by company, by role, and, for technicians, by assignment |
| Writes and reports | `POST /rest/v1/rpc/<function>` | Every change, plus reports such as dashboards and statistics | The database function. It takes the caller's identity from the JWT, never from a parameter, then checks role, company, and order state. |
| Privileged actions | `POST /functions/v1/<name>` | Creating companies and accounts, password resets, deactivation, changing email | The Edge Function verifies the JWT, then runs SQL that checks the caller's rights again |
| Files | `/storage/v1/object/...` | Order photos and signatures | Storage policies based on the file path (`{company_id}/{work_order_id}/...`) |

Design rules for the API:

- **Clients can read tables, but never write to them.** The `authenticated` role has `SELECT` only. Every insert, update, and delete goes through a named function, so the rules live in one place (`docs/db.md` section 1).
- **Every write function is a use case,** for example `accept_order`, `start_work`, or `create_work_order`. It is not a generic "update row".
- **Identity comes from the token.** Functions read the caller from `auth.uid()` and the `profiles` table. Roles are not read from the token. So a deactivated user, or a user who still has a temporary password, loses access on the next request.
- **Stable error codes.** A failed rule returns a short code, for example `invalid_order_state` or `photo_limit_reached`. Both apps map each code to an English message (`docs/db.md` section 8.1).
- **Each function is granted only to the role that needs it.** Account and company functions can be called only by Edge Functions, using the secret key.

The contract is [`docs/api/openapi.yaml`](../api/openapi.yaml). We write it by hand, not from PostgREST's generated spec. It covers only what the apps and the agent call, with our error codes and rules. It is kept in step with the migrations.

### What "the clients talk to the database directly" means here

The apps use the `supabase-js` library. So a call in the code looks like a database call:

```ts
supabase.rpc('accept_order', { p_order_id: orderId })
```

That line is really an HTTPS request to the REST API:

```http
POST https://<project-ref>.supabase.co/rest/v1/rpc/accept_order
apikey: <publishable key>
Authorization: Bearer <the technician's access token>
Content-Type: application/json

{ "p_order_id": "…" }
```

The client cannot run SQL. It can only read rows that RLS lets it see, and call functions it has been granted. The authorization the course asks for runs on the server, inside PostgreSQL, before any data is returned or changed. The app only hides buttons, so a bug in an app cannot show another company's data.

### The stack

| Part | Technology |
| --- | --- |
| Web app | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, hosted on Vercel |
| Mobile app | React Native with Expo, React Native Reusables, TanStack Query, Android APK built with EAS |
| Backend | Supabase: PostgreSQL 17, Auth, Data API (PostgREST), Storage, Realtime, Edge Functions |
| Business rules | PostgreSQL functions in a `private` schema, called through thin `public` wrappers |
| AI | Google Gemini through the Vercel AI SDK, called from the web server only |
| Push (planned) | Expo Push with Firebase Cloud Messaging |
| Maps | Google Maps URLs. The in-app map (MapLibre, OpenFreeMap, openrouteservice) is planned. |

`docs/Tech.md` lists every library with its version.

### How the agent uses the API

The agent is **AI order drafting** (PRD MGR-19). A manager describes a job in plain English, for example "AC leaking at Trubarjeva 5, Thursday afternoon, call 041 …". The agent proposes a complete work order, with the fields, a free technician with the right skills, and an appointment.

**Where it runs.** The agent runs on the web server, in the Next.js Server Action `draftOrderWithAi`. Its code is in `apps/web/src/lib/ai/`. The Gemini key stays on the server and never reaches the browser.

**Whose rights it has.** The agent uses the signed-in manager's own Supabase client, so every tool call is a normal API request with the manager's access token. RLS limits it to that manager's company. The agent can never see or do more than the manager can.

**Its tools.** All of them only read:

| Tool | API call |
| --- | --- |
| `list_technicians` | `GET /rest/v1/profiles` (active technicians and their specializations) |
| `check_availability` | `GET /rest/v1/order_technicians` joined with `work_orders` (open orders that overlap the slot) |
| `find_free_slots` | `GET /rest/v1/companies` (working days and hours) and the same `order_technicians` read |
| `submit_proposal` | No API call. Its input is the agent's final answer. |

**Writes.** The agent never writes. The proposal is shown to the manager, who can create the order, edit it first, or discard it. Only the **Create order** button saves the order, with the same call as the manual form: `POST /rest/v1/rpc/create_work_order`. So the confirmation before a write is enforced in code, not left to the model.

**Guardrails:**

- At most 6 agent steps, and a 90-second timeout.
- If a Gemini model is busy, slow, or removed, the next of five models drafts instead.
- Tool inputs are validated with Zod schemas.
- The agent's answer is checked again in code (`sanitizeProposal`). Unknown technicians are dropped, a phone number that is not in the description is removed, and conflicts are recalculated from fresh rows.
- Every step is shown to the manager in a "what the AI checked" list.
- If Gemini is busy or unavailable, the form says so and manual entry still works.

The agent's entry point is a Server Action inside the web app, not a public endpoint. So `openapi.yaml` documents the API that the agent *uses*, and not the Server Action itself.

## Consequences

- **Easier:**
  - One set of rules for the web app, the mobile app, and the agent. A rule is fixed once, in the database.
  - Company isolation holds even for hand-made API calls.
  - No server of our own to run. Sign-in, files, and live updates come with Supabase.
- **Harder:**
  - Business rules are written in PL/pgSQL. That is harder to debug and review than TypeScript.
  - URLs follow PostgREST's conventions (`/rest/v1/rpc/<function>`), not resource-style REST.
  - There are two error formats:
    - A rule that fails in a database function returns HTTP 400 with the code in `message`.
    - An Edge Function returns `{ "code": "…" }` with a matching status, such as 403, 409, or 422.
  - Leaving Supabase would mean rewriting the RLS policies, the functions, and the Storage and Realtime rules.
- **To watch:**
  - Every migration that adds or changes a function must update `docs/api/openapi.yaml` in the same pull request.
  - New tables need RLS and an explicit policy in the same migration.
  - The free plans: Supabase pauses an inactive project after a week, and the Gemini free tier has low daily limits.
