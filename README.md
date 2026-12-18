# Beyond the Terminal

A team and their coding agents run one client project together: a task board, an agent panel, question cards, and a program-manager chat. The API reads and writes Supabase through `backend/app/db.py`. The manager chat is `POST /chat`; it reads the live board and can answer a question, assign a task, or leave a note for an agent.

The UI lives in `frontend/`. The API, manager, and agent tools live in `backend/`.

## Run

Copy `.env.example` to `.env` first. The API needs `XAI_API_KEY` for the manager chat.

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

Ask the manager from the overview box, a quick-access chip, or **Ask Quo**. Answers use the live project data.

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

The Pydantic AI demo agents, with the same tokens, run from `demo/`:

```bash
cd demo
uv run python run_agents.py
```

`--speed 3` is the rehearsal pace. Details are in `demo/README.md`.

Reset the database to the Lindenhof seed:

```bash
cd backend
uv run python ../scripts/reset.py
```

## Run with Docker

The app (API + MCP server, and the web UI) runs from `docker-compose.yml`. It reads `.env` for the Supabase keys and `XAI_API_KEY`.

```bash
docker compose up --build -d          # web :3000, API :8000, MCP :8000/mcp
docker compose run --rm reset         # reload the Lindenhof seed
docker compose run --rm smoke         # MCP smoke test
docker compose down
```

Each demo agent runs in its own container from `docker-compose.agents.yml`. The agents join the app's network and call `http://api:8000/mcp`. Start the app first, then run one agent per terminal:

```bash
docker compose -f docker-compose.agents.yml up tom
docker compose -f docker-compose.agents.yml up sara
docker compose -f docker-compose.agents.yml up lena
```

`DEMO_SPEED=3` speeds them up for a rehearsal. `DEMO_MODEL=xai:grok-4-1-fast-non-reasoning` with `XAI_API_KEY` in `.env` uses a real model instead of the scripted one.

To point an agent at an MCP server somewhere else, such as an API running on your machine outside Docker:

```bash
docker build -f demo/Dockerfile -t btt-demo-agent .
docker run --rm -it -e MCP_URL=http://host.docker.internal:8000/mcp btt-demo-agent --only lena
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

Copy `.env.example` to `.env`. Each line says which part reads it. `SUPABASE_SERVICE_ROLE_KEY` stays in the API and never goes in `frontend/`. The reset script reads that key (or `SUPABASE_SECRET_KEY`) and reloads the Lindenhof seed. `XAI_API_KEY` stays in the API and is used by `POST /chat`.

Seeded agent tokens, one per agent: `grok-build-lena`, `claude-code-tom`, `sara-opencode`, `mock-agent`. The project id the UI already calls is `00000000-0000-0000-0000-000000000001`.
