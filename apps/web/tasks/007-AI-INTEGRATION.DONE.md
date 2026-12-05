# 007 — AI integration: draft a work order from a description

## Context

Today a manager creates a work order only by hand, in `CreateOrderSheet`. This task adds a second way in the same sheet: the manager describes the job in a few sentences. An AI then (1) extracts the order fields from the text, (2) acts as a multi-step agent that looks up technicians, checks overlaps and workload, and picks a technician, and (3) shows a proposal. The manager confirms it, edits it, or tries again.

**The agent is read-only.** None of its tools writes to the database. The only write is the existing `createWorkOrder` → `create_work_order` RPC, and it runs only when the manager clicks "Create order". That is the confirmation step, and the agent cannot bypass it. This is a demo project, so the AI runs on the Gemini free tier through the Vercel AI SDK (`ai`, `@ai-sdk/google`).

`docs/PRD.md` has no AI yet. Under `Claude.md`, the decisions below go into the docs before any code.

## Decisions (interview, 2026-11-27)

| # | Topic | Decision |
|---|---|---|
| 1 | Where | Wherever `CreateOrderSheet` is used: Dashboard, `/orders`, and the technician profile. On the profile the agent keeps that technician and only checks overlaps and the time. |
| 2 | Entry | The sheet opens on the manual form. A `Sparkles` icon in the header switches to AI mode, and Back returns to the manual form. |
| 3 | Runtime | A Server Action with no streaming. A spinner shows while it runs, then the proposal and a log of the agent's steps. |
| 4 | Model | Stable Gemini Flash, with the model name in an env variable. On 429 the sheet shows "AI is busy… or fill in the form manually". |
| 5 | Free | A technician is busy if they overlap any open order (`waiting`, `scheduled`, `in_progress`), whatever their confirmation (pending, accepted, or decline_requested). This is stricter than the MGR-7 warning, which counts accepted only. |
| 6 | Choosing | In this order: matching specialization, free in the slot, fewest scheduled minutes that day. Proposes 1 technician unless the text asks for more. |
| 7 | Time | No time in the text: the agent finds the earliest free slot in the next 5 working days, within company hours or 08:00–16:00. Time given: the agent keeps it. If nobody is free, technicians stay empty and the nearest free slot is offered as a button. Contact number, address, and client name are never invented. A missing field stays empty and is marked. |
| 8 | Language | English only, for input and output. |
| 9 | Proposal | A read-only summary. Edit opens the existing manual form filled with the proposal. Create order is enabled only once every required field is filled. |
| 10 | Explanation | A reason per technician, up to 2 free alternatives with a Swap button, and a collapsible "What the agent checked". |

## Flow

```
Sheet (manual) ──✨──▶ Describe (textarea, "Describe the job in English") ──Generate──▶
  Server Action draftOrderWithAi(text, technicianId?)
    requireRole("manager") → Zod input (10–2,000 characters)
    STEP 1  generateText + Output.object(extractedFieldsSchema)   // text → fields, nullable
    STEP 2  generateText + read-only tools, stopWhen stepCountIs(8)
            ends by calling the submit_proposal tool (no execute) → Zod
    STEP 3  sanitizeProposal (deterministic, in code, not the LLM)
  ◀── ActionResult<OrderProposal>  (nothing written to the database)
Proposal ── [Try again] (same text) │ [Edit] → form.reset(proposalToForm) → manual form
         └─ [Create order] → existing createWorkOrder(proposalToForm(p)) → existing CreatedState
```

### Agent tools

Every tool is read-only and runs through the manager's Supabase client, so RLS applies. No migration is needed, because RLS already allows these selects (`profiles_select`, `order_technicians_select`, `work_orders_select`, `companies_select`).

1. `list_technicians` — the company's active technicians: `id`, `full_name`, `specializations` from `profiles`. Same filter as [dashboard/page.tsx:96-102](apps/web/src/app/(manager)/dashboard/page.tsx#L96-L102).
2. `check_availability({ technician_ids, date, time, minutes })` — per technician: free or busy, the overlapping orders (code, title, from–to, confirmation), and the minutes already scheduled that day.
3. `find_free_slots({ technician_ids, minutes, from_date })` — the earliest free slots across 5 working days, on a 15-minute grid in `Europe/Ljubljana`. It uses `companies.working_days`, `work_start` and `work_end`, or Monday to Friday 08:00–16:00 when they are not set.
4. `submit_proposal(...)` — the final tool, with no `execute`. Input: the fields, `technician_ids` with reasons, up to 2 alternatives, `suggested_slot`, and a short summary.

Tools 2 and 3 share one select for the window: `order_technicians` (`technician_id`, `confirmation`) with `work_orders!inner` (`order_code`, `job_title`, `scheduled_start`, `scheduled_end`, `status`), where the status is `waiting`, `scheduled`, or `in_progress` and the appointment overlaps the window. The overlap and slot logic are pure functions.

### `sanitizeProposal`

A pure function, so the agent is never taken at its word:

- Drops any `technician_id` that is not an active technician of the company.
- Keeps the contact number only if its digits appear in the input text. Otherwise it is left empty, so a made-up number never reaches the form.
- Snaps `minutes` to `DURATION_OPTIONS` (15–480 in 15-minute steps), and checks the date and time formats.
- Recomputes the conflicts of the proposed technicians in code. The UI shows that result, not what the LLM claims.
- Drops alternatives and a `suggested_slot` that are not actually free.
- On the technician profile (`technicianId`), always keeps that technician and returns no alternatives.
- Sets `missing: string[]`: the required fields (A-16) that are still empty.

## Files

### New

`apps/web/src/lib/ai/` does not import `server-only`, so `scripts/verify.ts` can call it.

- `lib/ai/model.ts` — `google(process.env.GEMINI_MODEL ?? <default>)`. The key is `GOOGLE_GENERATIVE_AI_API_KEY`.
- `lib/ai/schemas.ts` — `extractedFieldsSchema`, `submitProposalSchema`, and the `OrderProposal` type (fields, technicians with reasons, alternatives, suggestedSlot, conflicts, missing, summary, steps). Enums come from `ORDER_PRIORITIES` and `ORDER_CATEGORIES` in [labels.ts](apps/web/src/lib/labels.ts).
- `lib/ai/schedule.ts` — `overlaps`, `bookedMinutes`, `findFreeSlots`. Uses `zonedDateTimeToIso`, `dayRange`, and `todayString` from [time.ts](apps/web/src/lib/time.ts).
- `lib/ai/proposal.ts` — `sanitizeProposal`, and `proposalToForm(p) → OrderFormInput`, which starts from `emptyOrderForm` in [work-order.ts](apps/web/src/lib/schemas/work-order.ts).
- `lib/ai/agent.ts` — `draftWorkOrder({ supabase, companyId, text, now, technicianId? })`: steps 1, 2, and 3. Builds `steps: { tool, input, summary }[]` from `result.steps` for the log. The prompt holds today's date and weekday in Ljubljana, decisions 5–8, and a ban on inventing data.
- `app/(manager)/orders/ai-actions.ts` — the `"use server"` action `draftOrderWithAi`. It follows the order in Tech.md 7.3, with no write and no revalidation. The call uses `maxRetries: 1` and an `abortSignal` of about 45 s. Errors map to these messages:
  - 429 or `RetryError`: "AI is busy right now. Try again in a minute or fill in the form manually."
  - Missing key: "AI drafting is not available."
  - Anything else: "AI could not draft this order. Try again or fill in the form manually."
- `components/manager/ai-order-describe.tsx` — the existing `Textarea` with the placeholder "Describe the job in English…", a character counter, and Generate with a `Spinner`.
- `components/manager/ai-order-proposal.tsx` — the summary:
  - Sections Job, Client, Appointment, Technicians, and Checklist. An empty required field shows a "Missing" marker.
  - Each technician shows a reason, and alternatives come with Swap. The appointment gets a "Use <slot>" button when a `suggestedSlot` exists.
  - "What the agent checked" is a native `<details>`. `components/ui` has no Collapsible, and this adds no dependency.
  - Footer: Try again, Edit, Create order.
  - Uses existing tokens and styles (`PRIMARY_ACTION`, `SECONDARY_ACTION`, `Badge`, `Alert`) and lucide icons (`Sparkles`).

### Changed

- [create-order-sheet.tsx](apps/web/src/components/manager/create-order-sheet.tsx) — adds `mode: "manual" | "describe" | "proposal"` and a `proposal` state.
  - `startFresh` returns to `manual`.
  - Edit runs `reset(proposalToForm(p))` and switches to `manual`.
  - Create calls the existing `createWorkOrder`, then `setCreated`, which shows the existing `CreatedState`.
  - The text is kept for Try again.
- [order-form-fields.tsx](apps/web/src/components/manager/order-form-fields.tsx) — `OrderFormFrame` gets an optional `headerAction?: ReactNode` for the ✨ button (aria-label "Describe with AI").
- `apps/web/package.json` — adds `ai` and `@ai-sdk/google`, each at its current major on the day of install.

### Docs (before any code)

- `docs/PRD.md`:
  - A scope row: "AI-assisted order drafting, read-only agent, confirmed by the manager".
  - `MGR-19`.
  - Decisions A-47 to A-56, taken from the table above and dated 2026-11-27.
- `docs/Tech.md`:
  - 2.2: rows for `ai` and `@ai-sdk/google`.
  - 2.4: a row for the Gemini API on the free tier.
  - New 7.6 "AI order drafting": the flow, the read-only tools, and `sanitizeProposal`.
  - 12.2: the free limits.
  - 12.3: `GOOGLE_GENERATIVE_AI_API_KEY` and `GEMINI_MODEL`, in `apps/web/.env.local` and Vercel, never `NEXT_PUBLIC_`.
  - 15.1: T-12.
  - 15.2 open checks: the model name and free limits on the day of implementation, the AI SDK API (`Output.object`, `stopWhen`), and Vercel `maxDuration` for the Server Action.
- `docs/db.md` — unchanged. There is no schema change and no new function.

## Order of work

1. Save this plan as `apps/web/tasks/007-AI-INTEGRATION.TODO.md` (done).
2. Update the docs (PRD, Tech.md).
3. Run `pnpm add ai @ai-sdk/google` in `apps/web`. The Gemini key is added by hand to `apps/web/.env.local`; the implementer never touches it.
4. Write `lib/ai/schedule.ts` and `proposal.ts`, with their tests.
5. Write `lib/ai/schemas.ts`, `model.ts`, and `agent.ts`.
6. Write `ai-actions.ts`.
7. Build the UI: `ai-order-describe`, `ai-order-proposal`, the sheet changes, and `headerAction`.
8. Run the checks.

## Verification (per `Claude.md`)

1. **Static checks:** `pnpm typecheck` and `pnpm lint` both pass clean. The report shows the actual output.
2. **Live evidence:** a throwaway `scripts/verify.ts` with relative imports, run with `pnpm tsx --env-file=apps/web/.env.local scripts/verify.ts`. It signs in as a real manager and calls `draftWorkOrder` with 3 texts:
   - (a) a full description with a time;
   - (b) no time, where a `suggestedSlot` is expected;
   - (c) a time when everyone is busy, where empty technicians and a slot are expected.

   This needs the demo manager's email and password as env variables. The proposals and the step logs go into the report, and the script is deleted afterwards. Before and after the script, `select count(*) from work_orders` through the Supabase MCP (read only) shows that the agent wrote nothing.
3. **Unit tests (4 at most),** run with `pnpm vitest run <file>`:
   - `schedule.test.ts`: overlap, and `findFreeSlots` with working hours and rollover to the next working day.
   - `proposal.test.ts`: a made-up contact number is removed, an unknown technician is dropped, and minutes are snapped.
4. **Manual QA:**
   - The ✨ entry on all three pages.
   - Generate, then the proposal shows.
   - Swap, and "Use slot".
   - Edit opens the manual form with the fields filled in and the overlap warning.
   - Create, then `CreatedState`, and the order appears in the list.
   - The message on 429.

## Known limitations

- **Gemini free tier:** Google may use prompts to improve its products, so use demo data only. Daily and per-minute limits are low, so the manual form is always the fallback.
- **The output is not deterministic:** the same text can give a different proposal. `sanitizeProposal` and the conflicts computed in code keep the proposal correct.
- **A technician can be taken in the meantime:** another manager can book the technician between the proposal and the click on Create. The existing MGR-7 warning covers this in the Edit form, but the summary does not.

## Review findings

Reviewed on 2026-11-27 against this spec, `Claude.md`, PRD A-47 to A-56, and Tech.md 7.6. The implementation was not changed. The evidence comes from:

- `pnpm typecheck` and `pnpm lint`, both clean;
- `pnpm vitest run` on `schedule.test.ts` and `proposal.test.ts`, with 4 of 4 passing;
- Supabase MCP queries;
- one throwaway `scripts/verify.ts`, since deleted. It signed in as the demo manager (Mercator, `GEMINI_MODEL=gemini-flash-lite-latest`) and ran four live drafts on Fri 27 Nov at about 18:25 Ljubljana time. Each took 3.8–5.9 s.

Before and after the drafts, `work_orders` held 12 rows and `order_technicians` 13, and the newest `created_at` stayed `2026-11-27 17:02:51+00`. The agent wrote nothing.

### Defects

**R-1: The offered slot is the earliest of the day, not the nearest (decision 7, A-51). Severity: medium.**

- **Behavior:** a time is given and nobody suitable is free then. "Nearest free time" offers the first free start of that day from the start of working hours, whatever time the manager asked for.
- **Evidence (live):**
  - Case (c) asked for a heating job on Mon 30 Nov at 09:00, for 1 hour. Andrej Zupan, the only heating technician, has WO-00012 from 09:00 to 10:00. The offer was **07:00**, but 08:00 (it ends as WO-00012 starts, and touching is not an overlap) and 10:00 are free and only 1 hour from the request.
  - Case (d) ran on the profile, with Andrej fixed, for 09:30. The offer was again **07:00**, 2.5 hours early, while 10:00 is free 30 minutes later.
  - A request for 20:00 would also get 07:00, from the same code path.
- **Cause:** `findFreeSlots` scans from `hours.start` and stops at the first free start of each day ([schedule.ts:127-135](apps/web/src/lib/ai/schedule.ts#L127-L135)). `find_free_slots` takes no target time ([agent.ts:307-312](apps/web/src/lib/ai/agent.ts#L307-L312)), so neither the agent nor `sanitizeProposal` can rank slots by distance from the requested time.
- **Note:** the spec's tool line (Agent tools, item 3: "the earliest free slots") leads to this. Decision 7 and A-51 say "nearest".
- **Reproduce:**
  1. Open `/orders`, click New work order, then click ✨.
  2. Enter: "The heating does not work in the flat of Marija Kovac, Celovska 40, Ljubljana. Phone 040 777 333. Monday 30 November at 09:00, one hour."
  3. Click Generate.
  - Expected: a slot at 08:00 or 10:00.
  - Actual: "Nearest free time: Monday, 30 Nov at 07:00".

**R-2: `scripts/verify.ts` cannot load `draftWorkOrder` with the spec's command (Files, Verification 2). Severity: low.**

- **Behavior:** `pnpm tsx --env-file=… scripts/verify.ts` with relative imports fails with `Error: Cannot find module '@/lib/labels'`. The require stack is `apps/web/src/lib/ai/agent.ts`, then `scripts/verify.ts`.
- **Cause:** [agent.ts:5-15](apps/web/src/lib/ai/agent.ts#L5-L15) imports `@/lib/database.types`, `@/lib/labels`, and `@/lib/time`. The rest of the chain was switched to relative paths in this diff (`schemas/work-order.ts`). Tech.md 7.6 says `scripts/verify.ts` can call `draftWorkOrder`.
- **Workaround used for this review:** `pnpm tsx --tsconfig apps/web/tsconfig.json --env-file=.env.local --env-file=apps/web/.env.local scripts/verify.ts`

### Uncertainties (a decision for the owner, not counted as defects)

- **U-1 Model (decision 4, "Stable Gemini Flash"):** the code defaults to `gemini-flash-latest`, which is an alias. `.env.local` sets `gemini-flash-lite-latest`, which is Flash-Lite and also an alias. Tech.md 15.2 says why: Flash returned 503. It is open whether this counts as "stable Flash".
- **U-2 Verification (b) and A-51 disagree:**
  - Verification (b) expects a `suggestedSlot` when the description has no time.
  - The code puts the earliest slot into the date and time and leaves `suggestedSlot` null, as A-51 says ("proposes the earliest slot").
  - Live (b) gave Sat 28 Nov 07:00 with Simon Golob and `suggestedSlot: null`.
- **U-3 Step limit:** the agent stops after 6 steps (`isStepCount(6)`), but the Flow says `stepCountIs(8)`. Tech.md 7.6 documents the 6. The live drafts used 3–4 tool steps.
- **U-4 Shapes differ from the spec but behave the same:**
  - There is no `missing: string[]`. `proposalProblems()` checks the proposal against `orderFormSchema` instead. Live (b) returned `["contact_number"]`.
  - `steps` are `{ label, detail }`, not `{ tool, input, summary }`.
- **U-5 "Use this time" may assign too many technicians:** it assigns every technician in the suggested slot (`applySuggestedSlot` uses `slot.technicians`), with no cap at the requested count (decision 6). This did not show up live, because only one technician was suitable.
- **U-6 Tech.md 15.2 is missing one check:** it does not list the AI SDK API check (`Output.object`, `stopWhen`). Section 15.3 records that check as done against the AI SDK 7.0.183 docs on 2026-11-27.

### Not verified

- **Server action guards:** `requireRole`, the 10–2,000 Zod check, `maxRetries`, the 45 s abort, and the error mapping. A Server Action needs the Next request context, so the script could not call it, and the UI disables Generate outside 10–2,000 characters.
- **Fewest booked minutes as tie-breaker, and more than one technician on request:** the live data had no such case. Every matching candidate had 0 minutes booked.
- **`sanitizeProposal` dropping a busy alternative or suggested slot:** no test or live case reached it.
- **Monday to Friday 08:00–16:00 fallback in `loadWorkHours`:** both companies have working hours set. The unit test covers only `findFreeSlots` with `DEFAULT_WORK_HOURS`.

### Manual QA still to run after the rework

1. Open `/dashboard`, `/orders` (New work order), and a technician profile (Assign work order). Each sheet opens on the manual form with a ✨ button (label "Describe with AI") in the header.
2. Click ✨. The "Describe with AI" view appears with the placeholder, a counter "0 / 2,000", and Generate disabled. The back arrow returns to the manual form.
3. Type 10 or more characters. Generate is enabled. Click it. The text area locks, the spinner reads "Reading the description, then checking technicians…", and then "Proposed work order" opens with Job, Client, Appointment, Technicians, and Checklist.
4. Open "What the agent checked". The numbered steps are listed. Close it again.
5. Generate with a description that has no phone number. Contact number shows "Missing", Create order is disabled, and "Fill in the missing details in Edit to create the order." appears.
6. Generate with the computer job from case (a) (Tue 1 Dec 10:00). One technician appears with a reason, and "Free alternatives" lists another one. Click Swap. The two change places.
7. Generate with the heating text from R-1. "No technician is proposed" and a free-time box appear. Click "Use this time". The date and time change, and Andrej Zupan is the technician.
8. Click Edit. The manual form opens with every proposed field filled in. To see the MGR-7 warning, the technician must have an **accepted** order at that time. WO-00012 is only pending, so the warning does not show for it (A-49 against MGR-7).
9. Click Try again on a proposal. The same text is sent again, and a new proposal replaces the old one.
10. Click Create order on a complete proposal. "WO-xxxxx created" appears, and the order is in the `/orders` list.
11. On Andrej Zupan's profile, generate the boiler text from case (d) (Mon 30 Nov 09:30). Andrej stays on the order, "Possible schedule overlap" names WO-00012, and there are no alternatives.
12. Remove `GOOGLE_GENERATIVE_AI_API_KEY`, restart `pnpm dev`, and click Generate. "AI drafting is not available. Fill in the form manually." appears. Restore the key.
13. Click Generate repeatedly until the free-tier limit is reached. "AI is busy right now. Try again in a minute or fill in the form manually." appears, and the manual form still works.
