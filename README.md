# Beyond the Terminal

A team and their coding agents run one client project together: a task board, an agent panel, and question cards. Phase 1 is the shared contract and working stubs. Nothing in this phase reads or writes the database.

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

`agents/smoke.py` reads `MCP_URL`. The default is `http://localhost:8000/mcp`. `ask_question` waits up to 25 seconds.

## Regenerate web types

With the API running:

```bash
./scripts/gen-types.sh
```

That writes `frontend/lib/api-types.ts`. Do not edit that file by hand.

## Team rules

- Each lane owns its own folders. UI work stays in `frontend/`. API, fixtures, and tool work stay in `backend/`. Agent scripts stay in `agents/`.
- Changes to `backend/app/schemas.py` go in one pull request with regenerated `frontend/lib/api-types.ts`.
- All database access goes through `backend/app/db.py`.
- `main` must always run.

## Environment

Copy `.env.example` to `.env`. Each line says which part reads it. `SUPABASE_SERVICE_ROLE_KEY` stays in the API and never goes in `frontend/`.
