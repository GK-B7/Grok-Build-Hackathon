# Beyond the Terminal

A web app where a team and their AI coding agents run one client project together.
Next.js UI, FastAPI backend with FastMCP mounted at `/mcp`, Supabase for the database and Realtime.

## Layout and ownership

- `frontend/` — UI lane. Typed client is `frontend/lib/api.ts`.
- `backend/app/` — Backend lane. `backend/app/schemas.py` is the shared contract, not a private Backend file.
- `backend/mcp/` — MCP lane. Tools and bearer-token auth.
- `agents/` — Agents & demo lane. Smoke test, mock agent, prompt, MCP configs.
- `supabase/` — Backend lane. Migration and Lindenhof seed.
- `scripts/` — `reset.py` (Backend) and `gen-types.sh`.

## Rules

- `backend/app/schemas.py` is the contract. Change it only in one pull request that also regenerates the TS types, and say so in the summary.
- All database access goes through `backend/app/db.py`. Every write also writes an `events` row there.
- The MCP tools in `backend/mcp/` only call `db.py`. They never contain SQL.
- Generated files are never edited by hand. `frontend/lib/api-types.ts` comes from `./scripts/gen-types.sh` while the API is running.
- Do not edit files outside the folder you were asked to work in. If you need a change elsewhere, stop and list it.
- `main` must always run.

## Commands

Start the API (http://localhost:8000):

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

Start the web app (http://localhost:3000):

```bash
cd frontend
npm run dev
```

Reset the database to the Lindenhof seed:

```bash
cd backend
uv run python ../scripts/reset.py
```

Regenerate the TS types, with the API running, from the repo root:

```bash
./scripts/gen-types.sh
```

Run the MCP smoke test, with the API running:

```bash
cd backend
uv run python ../agents/smoke.py
```

`agents/smoke.py` reads `MCP_URL`. The default is `http://localhost:8000/mcp`.

## MCP tools

The server sets task statuses. An agent never sets a status. Every result has `next_action`. `ask_question` and `wait_for_next_task` return `call_again` after about 25 seconds.

- `get_my_task` — current task, client request, open `question_id`, and undelivered team notes. An `up_next` task becomes `in_progress`.
- `share_plan` — stores the agent's plan as short steps.
- `report_progress` — records `step`, `detail`, and `plan_step`, and returns any team notes.
- `ask_question` — opens one question, or keeps waiting on `question_id`. Reuses an unanswered question.
- `finish_task` — marks the current task done with a summary.
- `wait_for_next_task` — waits until an `up_next` task is assigned to this agent.

## Demo data

The seeded project is Email module for Hausverwaltung Lindenhof, id `00000000-0000-0000-0000-000000000001`.
Agent tokens: `grok-build-lena`, `claude-code-tom`, `sara-opencode`, `mock-agent`.

## More detail

For the full plan, lanes and end-to-end check, see docs/PROJECT_PLAN.md.
