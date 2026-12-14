# 012 — Add and Remove Technicians in the AI Proposal

| | |
| --- | --- |
| **Status** | TODO |
| **Date** | 2026-12-13 |
| **App** | Web (manager) |
| **Requirements** | MGR-19, A-50, A-55 |
| **Prototype** | None. The layout follows `docs/design.md`. |

## 1. Goal

In the AI proposal, a free alternative can today only be swapped in for the first proposed technician ([proposal.ts](apps/web/src/lib/ai/proposal.ts) `swapTechnician`, line 265). Let the manager also add an alternative to the order, next to Swap, and remove a proposed technician again.

- **Add:** a button next to Swap on each alternative. It adds that technician to the proposed technicians.
- **Remove:** an icon button on each proposed technician when more than one is proposed. The removed technician returns to the alternatives.
- **Swap:** keeps replacing the first proposed technician, as today.

There is no extra limit. The order takes the same number of technicians as manual entry (`technician_ids` up to 100, `lib/schemas/work-order.ts:48`). In practice the AI offers at most 2 alternatives (`MAX_ALTERNATIVES`).

## 2. Conflicts with the current docs

- PRD A-55 says alternatives can be "swapped in with one click", and does not mention adding or removing. Step 1 amends it.

## 3. Confirmed decisions (amend PRD A-55)

| ID | Topic | Decision |
| --- | --- | --- |
| A-55 | Explanation (amended on 2026-12-13) | Each proposed technician has a short reason. Up to 2 free alternatives can be swapped in for the first technician, or added to the order, with one click. When more than one technician is proposed, each can be removed and returns to the alternatives. A collapsible list shows what the AI checked, step by step. |

## 4. Implementation

### Step 1: Documentation

- Amend A-55 in `docs/PRD.md` section 13 as above.

### Step 2: Pure functions in `apps/web/src/lib/ai/proposal.ts`

Put these next to `swapTechnician`:

- `addTechnician(proposal, alternativeIndex)`
  - Moves the alternative to the end of `technicians` and removes it from `alternatives`.
  - `conflicts` stays as it is. Alternatives are free at the slot by construction (`isFree` in `sanitizeProposal`).
- `removeTechnician(proposal, technicianId)`
  - Returns the proposal unchanged when only one technician is proposed, or when the ID is `fixedTechnicianId`.
  - Otherwise moves the technician to the front of `alternatives`, as swap does, and drops that technician's `conflicts`.

`proposalToForm` already sends every proposed technician as `technician_ids`, so Create order needs no change.

### Step 3: Components

- [ai-order-proposal.tsx](apps/web/src/components/manager/ai-order-proposal.tsx):
  - Add the props `onAdd(alternativeIndex)` and `onRemove(technicianId)`.
  - **Free alternatives** (lines 181-210): when at least one technician is proposed, show Swap and Add side by side. Add is `variant="outline" size="sm"` with the accessible name "Add {name}". With no technician proposed, keep the single Assign button.
  - **Proposed technicians** (lines 168-179): use the existing `action` slot of `TechnicianItem` for an icon button.
    - Icon `X`, `variant="ghost" size="icon-sm"`, accessible name "Remove {name}".
    - Shown only when more than one technician is proposed, and never for a technician fixed by the profile.
- [create-order-sheet.tsx](apps/web/src/components/manager/create-order-sheet.tsx) line 205: wire
  - `onAdd={(index) => setProposal(addTechnician(proposal, index))}`;
  - `onRemove={(id) => setProposal(removeTechnician(proposal, id))}`.

No database, server action or AI prompt change.

## 5. Verification (per CLAUDE.md)

1. Run `pnpm typecheck` and `pnpm lint`, and paste the real output.
2. Unit tests in `apps/web/src/lib/ai/proposal.test.ts`, run with `pnpm vitest run apps/web/src/lib/ai/proposal.test.ts`, two tests at most:
   - `addTechnician` moves the alternative and keeps the order of the list;
   - `removeTechnician` returns the technician to the alternatives and drops their conflicts. It refuses the last technician and the fixed technician.
3. No `scripts/verify.ts`, because no server action or API route changes.
4. Manual QA:
   1. Describe a job with AI.
   2. On the proposal, click Add on an alternative. Both technicians are proposed.
   3. Click Remove on one of them. It returns to Free alternatives.
   4. Click Swap. The first technician is replaced.
   5. Click Create order. The order has every proposed technician, and the status is `Waiting`.
   6. Open the AI proposal from a technician profile. It shows no Add or Remove.

## 6. Known limitations

- Only the alternatives the AI found free at the proposed time can be added. Any other technician is added through Edit, which opens the manual form.

## Manual QA

Before you start: sign in as a manager whose company has at least 3 active technicians with a matching specialization (for example Air conditioning) who are all free tomorrow at 10:00.

1. Open `/orders`, click **Assign work order**, then **Describe with AI**. Enter `AC not cooling at Ana Novak, Prešernova 5, Ljubljana. Call 041 234 567. Tomorrow at 10:00. One technician.` and generate.
   - Expected: the proposal shows one technician under **Technicians**, with no X button on its card. **Free alternatives** lists one or two technicians.
   - Expected: each alternative shows **Swap** and **Add** side by side on one row, the same height, inside the card, without wrapping or clipping.
   - If no alternative is shown, click **Try again**, or describe a time when more technicians are free.
2. Click **Add** on the first alternative.
   - Expected: that technician appears at the bottom of **Technicians** and is gone from **Free alternatives**.
   - Expected: both proposed technicians now have an X button at the right of their card. If no alternative is left, the **Free alternatives** heading disappears.
3. Press Tab until the X button of the added technician is focused.
   - Expected: a visible focus outline. Hovering over it shows a light background.
4. Click that X button.
   - Expected: the technician moves back to the top of **Free alternatives**, with **Swap** and **Add**.
   - Expected: no X button is left, because only one technician is proposed.
5. Click **Swap** on an alternative.
   - Expected: the alternative replaces the proposed technician. The replaced technician appears at the top of **Free alternatives**.
6. Click **Add** on an alternative so that two technicians are proposed, then click **Create order**.
   - Expected: the success screen says `WO-… created` and "The 2 technicians were notified and need to confirm the order."
   - Expected: open the order in `/orders`. It lists both technicians, and its status is **Waiting**.
7. Open `/team`, open one technician's profile, click **Assign work order**, then **Describe with AI**, and generate a proposal for any job.
   - Expected: only that technician is under **Technicians**, with no X button.
   - Expected: there is no **Free alternatives** section and no **Add** button.
