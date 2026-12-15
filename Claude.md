Claude.md
# Project rules

## Sources of truth

Read the relevant file before changing anything:

- Product requirements: `docs/PRD.md`
- Architecture and tech: `docs/Tech.md`
- Database schema and access rules: `docs/db.md`
- UI and design rules: `docs/Design.md`
- Feature specifications for web app: `apps/web/tasks/`
- Feature specifications for mobile app: `apps/mobile/tasks/`

In `tasks/`, read only files ending in `.TODO.md` or `.REWORK.md`. Never open a `.DONE.md` or `.QA.md` file — that work is finished or waiting on me, and reading it only burns context.

## Hard rules

- Do not invent product requirements that are not in `docs/PRD.md`. If something is missing, stop and ask.
- Follow `docs/Tech.md` before introducing a new pattern, library, or dependency.
- Follow `docs/DB.md` before creating or changing tables.
- Follow `docs/Design.md` before building UI.
- All Supabase work — queries, migrations, schema changes — goes through the Supabase MCP.
- Schema changes ship as versioned migration files. No ad-hoc SQL.
- Every new table enables RLS and declares an explicit policy in the same migration. A table without a policy is not done.
- Reuse existing components and design tokens before creating new ones.
- Do not read README.md file, do not use his context for development, your main source of context is PRD.md file in docs/PRD.md

## Verification

GitHub Actions runs `pnpm typecheck`, `pnpm lint`, and `pnpm vitest run` on every pull request to `main`. After a merge it builds the Docker image, deploys it to Render, and checks the live site (`.github/workflows/`, `docs/Tech.md` section 13.4). Change those workflows only when a task asks for it, and add no other kind of check to them.

There is no E2E suite, and you must never create one. Do not install Playwright, Cypress, or Jest. Do not add a testing config or a `test` script. Do not write a test that starts a browser.

CI does not replace your own checks. Verification is three things, in this order:

1. Static checks: Run `pnpm typecheck` and `pnpm lint`. Both pass clean before you report. Paste the actual output, not a summary.

2. Live evidence: Anything that touches the database: after the change, query it through the Supabase MCP and paste the real rows into your report. Anything that touches an API route or a server action: write one throwaway script at `scripts/verify.ts`, run it with `pnpm tsx scripts/verify.ts`, paste the output, then delete the file. One script per task, deleted before the task closes.

3. Unit tests, sparingly: Only for a pure function carrying real logic — money or date math, slug and ID generation, permission and access checks, parsing. Colocate as `*.test.ts`, run with `pnpm vitest run <file>`. Do not test thin wrappers, mappers, or glue. If a task seems to need more than four unit tests, you are testing the wrong layer — stop and tell me.

Every check must finish in seconds. If a check would take longer than that, it is the wrong check.

Anything you cannot verify this way is a manual QA item. Never claim behavior works because the code looks correct — that is a manual item, not a pass.

## End-of-task report

Report in this order, nothing else:

1. What changed — one paragraph.
2. Files changed — list.
3. Checks run — each command and its actual output.
4. Manual QA checklist — numbered steps I can click through, each with the expected result. This is the part I execute on camera, so write it as instructions to a human, not as a summary.
5. Known limitations.
6. Not verified — anything you could not check, and why.

