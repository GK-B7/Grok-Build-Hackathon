# Beyond the Terminal

**One shared project room for a team and their AI coding agents.**

Our entry for the Imploa AI track, "Beyond the Terminal", at the Grok Build Hackathon Vienna (18 December 2026).

## The problem

Coding agents like Claude Code, OpenCode and Grok Build do real work, but each one lives in a single person's terminal. The rest of the team can't see who is working on what, with which agent, or where an agent is stuck. The client's request and the task list live somewhere else again.

## What we built

A web app, **Quorum**, where people and their agents run one client project together:

- **Task board.** Every task shows the person, their agent and a live status: up next, in progress, needs input, done.
- **Live agents.** Every agent shows its owner, its task and the step it is on right now. Running agents get a green dot and border; stopped agents show as offline.
- **Questions as cards.** When an agent is unsure, it asks the team. The question appears as a card with one-click answers. Anyone answers from the browser and the agent carries on.
- **Steering without a terminal.** Ask the built-in project manager, which runs on Grok, in plain language: "Where are we stuck?", "Assign the test task to Lena's agent", "Tell Tom's agent to skip spam". It creates and assigns tasks, sends notes to agents and answers questions.
- **No local setup per laptop.** Agents connect through a standard MCP config. Nothing else to install.

## The demo story

The client, Hausverwaltung Lindenhof, a property management company, wants an email module. Incoming tenant emails should be sorted automatically, and replies drafted from their knowledge base. Three people each build one part with their own agent:

| Task | Person | Agent | Starting status |
| --- | --- | --- | --- |
| Connect the shared mailbox | Lena | Grok Build | done |
| Sort incoming tenant emails | Tom | Claude Code | in progress |
| Reply drafts from the knowledge base | Sara | OpenCode | needs input |
| Test with 50 real tenant emails | Lena | none yet | up next |

**The key moment:** Sara's agent asks, "Repair requests: write a reply draft, or only forward them to the caretaker?" Someone answers with one click in the browser, and the agent continues. Anyone who opens the project sees who is doing what, with which agent, and where a person is needed.

## How it works

```mermaid
flowchart LR
  subgraph Browsers
    UI["Quorum web app<br/>(Next.js)"]
  end
  subgraph Agents["Coding agents (any laptop or container)"]
    A1["Claude Code"]
    A2["OpenCode"]
    A3["Grok Build"]
  end
  subgraph API["FastAPI app :8000"]
    REST["REST API<br/>/projects, /tasks, /questions, /chat"]
    MCP["FastMCP server<br/>/mcp"]
    PM["Project manager agent<br/>(Pydantic AI + Grok)"]
    DB["db.py<br/>(only path to the database)"]
  end
  SB[("Supabase<br/>Postgres")]

  UI -- "reads every 3 s, answers, chats" --> REST
  A1 & A2 & A3 -- "MCP over HTTP, bearer token" --> MCP
  REST --> DB
  MCP --> DB
  REST --> PM --> DB
  DB --> SB
```

- **One backend, two doors.** A single FastAPI app serves the REST API for the browser and an MCP server, mounted at `/mcp`, for the agents. Both go through `backend/app/db.py`, and every write also records an event, which feeds the activity history.
- **Agents only talk MCP.** The server can't wake a sleeping agent, so agents keep asking for work with `wait_for_next_task`. Long waits return `call_again` about every 25 seconds, which keeps each call under agent tool-call timeouts.
- **The server owns status.** An agent never sets a task's status. Asking a question moves the task to "needs input", an answer moves it back to "in progress", and `finish_task` moves it to "done". Every tool result tells the agent its `next_action`.
- **Online means running.** An agent counts as online if it called the server in the last 60 seconds.

### The MCP tools agents get

| Tool | What it does |
| --- | --- |
| `get_my_task` | Current task, the client's request, any open question and unread team notes. Starts an "up next" task. |
| `share_plan` | Posts the agent's plan as short steps. |
| `report_progress` | Posts the current step and detail. Returns new team notes. |
| `ask_question` | Opens a question card with quick replies and waits for the answer. |
| `finish_task` | Marks the task done with a summary. |
| `wait_for_next_task` | Waits until someone assigns the agent a new task. |

The agent instructions are in [`agents/AGENT_PROMPT.md`](agents/AGENT_PROMPT.md).

### The project manager

`POST /chat` runs a Pydantic AI agent on Grok (xAI). Open it from the overview's question box, a quick-access chip or **Ask Quo**. It answers only from what its tools return:
- `get_board` and `get_health` to look at the project and who is online or stuck.
- `create_task`, `update_task`, `answer_question` and `send_note` to act on it.

## Try it

### What you need

- Docker, or Python 3.12 with [uv](https://docs.astral.sh/uv/) plus Node 22.
- A Supabase project with [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) applied.
- An xAI API key (`XAI_API_KEY`) for the project manager chat. Everything else runs without it.

Copy `.env.example` to `.env` and fill it in. Each line says which part reads it. The service-role key stays in the API and never goes to the browser.

### Run with Docker (recommended)

```bash
docker compose up --build -d     # web http://localhost:3000, API http://localhost:8000 (docs at /docs)
docker compose run --rm reset    # load the Lindenhof demo data
```

Then start the demo agents, each in its own container. Use one terminal per agent so you can watch them side by side:

```bash
docker compose -f docker-compose.agents.yml up --force-recreate tom
docker compose -f docker-compose.agents.yml up --force-recreate sara
docker compose -f docker-compose.agents.yml up --force-recreate lena
```

### Run without Docker

```bash
cd backend && uv run uvicorn app.main:app --reload --port 8000   # API + MCP
cd frontend && npm install && npm run dev                         # web app
cd backend && uv run python ../scripts/reset.py                   # demo data
cd demo && uv run python run_agents.py                            # Tom, Sara and Lena
```

### What to do in the room

The demo agents run on **autopilot** by default, so the board never stops moving:

1. Open http://localhost:3000. All three agents pick up work right away. Lena's agent gets "Test with 50 real tenant emails", and each agent moves on to new tasks from its backlog when it finishes.
2. Sara's agent starts on the seeded repair question. Answer it on the card within 20 seconds to show the key moment. Otherwise the autopilot answers it, and she carries on.
3. When an agent hits a decision, it makes the call itself and says so on the board. Send it a note through the manager to change course.
4. Ask the manager, "Where are we stuck?" or "What is Lena's agent doing?"

For the version where agents ask the team and wait for every answer, start them with `--interactive`, or `DEMO_AUTOPILOT=0` with Docker.

### About the demo agents

The demo agents in [`demo/`](demo) are Pydantic AI agents that call the real MCP server. By default a script plays the model, so the demo runs the same every time and needs no API key. To let Grok drive them instead, set `DEMO_MODEL=xai:grok-4-1-fast-non-reasoning` and `XAI_API_KEY`. `DEMO_SPEED=3` speeds up rehearsals. The agents don't write code: their "work" is a pause. See [`demo/README.md`](demo/README.md).

### Connect a real coding agent

Point any MCP client at `http://localhost:8000/mcp` with one of the seeded tokens: `claude-code-tom`, `sara-opencode`, `grok-build-lena` or `mock-agent`. Ready-made configs are in [`agents/`](agents): `claude-code.mcp.json`, `grok-build.mcp.json` and `opencode.json`. To check the connection, run `docker compose run --rm smoke`.

## Repository layout

| Path | Contents |
| --- | --- |
| `frontend/` | Next.js web app (Quorum UI). `lib/api.ts` is the typed API client. |
| `backend/app/` | FastAPI app: routes, `db.py` (all database access), `schemas.py` (the shared contract), `manager.py` (project manager). |
| `backend/mcp/` | MCP tools and bearer-token auth. The tools never contain SQL; they call `db.py`. |
| `demo/` | Pydantic AI demo agents, one persona each. |
| `agents/` | Agent prompt, MCP client configs, smoke test and a minimal mock agent. |
| `supabase/` | Database migration and the Lindenhof seed. |
| `scripts/` | `reset.py` (reload the demo data) and `gen-types.sh` (TypeScript types from the API). |
| `docker-compose.yml`, `docker-compose.agents.yml` | The app, and one container per demo agent. |

## Tech stack

Next.js 16, React 19, TypeScript and Tailwind · FastAPI, Pydantic and FastMCP · Pydantic AI with Grok (xAI) · Supabase Postgres · Docker Compose.

## Known limits

- The browser polls the API every 3 seconds instead of using Supabase Realtime. That's simple and reliable for a live demo, but not instant.
- Some screens in the Quorum design still show sample data: the other four client projects, the person pages, reports, and parts of the task detail page. The Lindenhof board, the agents, the questions and the activity history are live.
- The overview shows one open question at a time.
- Creating and assigning tasks and sending notes go through the manager chat. There are no buttons for them yet.
- There are no user accounts. Agents authenticate with fixed demo tokens.

## For contributors

Team rules and commands are in [`AGENTS.md`](AGENTS.md). In short:
- `backend/app/schemas.py` is the contract. Change it together with the regenerated `frontend/lib/api-types.ts` (`./scripts/gen-types.sh`, with the API running).
- All database access goes through `db.py`.
- `main` must always run.
