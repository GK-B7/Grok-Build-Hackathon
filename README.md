# Beyond the Terminal

A team and their coding agents run one client project together: a task board, an agent panel, and question cards. The API reads and writes Supabase through `backend/app/db.py`.

The UI lives in `frontend/`. The API and agent tools live in `backend/`.

## Run

Start the API (http://localhost:8000, docs at /docs):

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000
```

Start the web app (http://localhost:3000):

```bash
cd frontend
npm run dev
```

Call the agent tools:

```bash
cd backend
uv run python ../agents/smoke.py
```

`agents/smoke.py` reads `MCP_URL`. The default is `http://localhost:8000/mcp`.

Run the three dummy agents (Tom, Sara, and Lena) against that same MCP server:

```bash
cd backend
.venv/bin/python ../agents/mock_agent.py
```

`--speed 4` shortens the pauses between progress lines. Tokens and client configs are in `agents/`.

Reset the database to the Lindenhof seed (migration, then a full wipe, then seed):

```bash
cd backend
uv run python ../scripts/reset.py
```

## Regenerate web types

With the API running:

```bash
./scripts/gen-types.sh
```

That writes `frontend/lib/api-types.ts`. Do not edit that file by hand.

## Team rules

- Each lane owns its own folders. UI work stays in `frontend/`. MCP tools stay in `backend/mcp/`. Agent scripts stay in `agents/`.
- Backend owns `backend/app/` except `schemas.py`, plus `supabase/` and `scripts/reset.py`.
- Changes to `backend/app/schemas.py` go in one pull request with regenerated `frontend/lib/api-types.ts`. Do not rename `db.py` functions; the MCP tools call them.
- All database access goes through `backend/app/db.py`.
- `main` must always run.

## Environment

Copy `.env.example` to `.env`. Each line says which part reads it. `SUPABASE_SERVICE_ROLE_KEY` stays in the API and never goes in `frontend/`. The reset script reads that key (or `SUPABASE_SECRET_KEY`) and reloads the Lindenhof seed through the API.

Seeded agent tokens, one per agent: `grok-build-lena`, `claude-code-tom`, `sara-opencode`, `mock-agent`. The project id the UI already calls is `00000000-0000-0000-0000-000000000001`.
