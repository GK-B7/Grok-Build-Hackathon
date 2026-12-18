# Beyond the Terminal — project plan

Dec 18, 2026 · @Isaac

## The challenge

We are building one web app where a team of two or more people and their AI coding agents run a client project together. It is our entry for the Imploa AI track, “Beyond the Terminal”, at the Grok Build Hackathon Vienna on 18 December 2026.

**The problem.** Agents like Claude Code, OpenCode and Grok Build write code, emails and documents, but each lives in one person’s terminal. The rest of the team cannot see who is working on what, with which agent, or where an agent is stuck. Client requests and tasks live somewhere else.

**What the prototype must do**

1. **Task board:** every task shows who works on it, with which agent, and its live status: up next, in progress, needs input, done.
2. **Agent panel:** every agent with its owner, its current task and what it is doing right now.
3. **Steering without commands:** anyone can create a task, assign it to a person and their agent, or answer an agent’s question from the UI. Questions appear as cards with quick-reply buttons and a text field.
4. **One project, one place:** the client request, the tasks and the agents’ progress sit together.
5. **Real teamwork:** two or more people on their own laptops see the same state live, including who is online.

**What a strong demo shows:** two people on two laptops in one shared project, live; an agent asks a question and a teammate answers it from the UI; every task shows its person, agent and status; at least one real coding agent connected, not only mock data.

## Demo scenario

The client, Hausverwaltung Lindenhof, is a property management company that wants an email module: incoming tenant emails are sorted automatically, and replies are drafted from their knowledge base. Lena, Tom and Sara are online, each building one function with their own agent.

| Task | Person | Agent | Status |
| --- | --- | --- | --- |
| Connect the shared mailbox | Lena | Grok Build | done |
| Sort incoming tenant emails | Tom | Claude Code | in progress |
| Reply drafts from the knowledge base | Sara | OpenCode | needs input |
| Test with 50 real tenant emails | Lena | — | up next |

**The key moment:** OpenCode asks Sara, “Repair requests: write a reply draft, or only forward them to the caretaker?” Sara answers with one click in the UI, and the agent continues. Anyone who opens the project sees at a glance who works on which function, with which agent, and where help is needed.

## Architecture and stack

Agents report only through MCP: there is no local bridge, so nothing needs installing on each laptop beyond the agent’s MCP config. One FastAPI app holds both the REST API for the UI and the FastMCP server for the agents. Supabase stores everything and pushes changes live to every browser.

*Diagram: Agents talk to FastMCP; Supabase pushes every change to every browser (architecture · UI, FastAPI app, Supabase)*

The UI sends steering actions to the REST API and gets every change, plus who is online, from Supabase Realtime. Agents call the FastMCP tools, which write to Postgres the same way.

| Part | Choice | Role |
| --- | --- | --- |
| UI | Next.js (App Router), TypeScript, Tailwind | Task board, agent panel, question cards, project view |
| Backend | FastAPI (Python), Pydantic | REST API for steering; the Pydantic schemas are the contract |
| MCP server | FastMCP, mounted in the FastAPI app at /mcp | Tools the agents call over Streamable HTTP |
| Database and realtime | Supabase: Postgres, Realtime, Presence | Stores all state; pushes changes and presence to every browser |
| Agents | Mock agent first, then OpenCode, Claude Code or Grok Build | Connect through their MCP config |

**Trade-offs of MCP only.** The server cannot wake an idle agent, so each agent loops on `wait_for_next_task`. Long waits return “call again” about every 30 s to stay under the agents’ tool-call timeouts. The agent panel only updates when an agent reports, so agents are told to call `report_progress` often. A local bridge that streams the agent’s raw output stays a later option if the live feed matters.

## Data model, API and MCP tools

This is a first draft of the contract. The team settles it together in phase 0, screens first and tables last.

**Supabase tables**

| Table | Key fields |
| --- | --- |
| projects | id, name, client, client\_request |
| people | id, name (who is online comes from Realtime Presence, not a column) |
| agents | id, kind, owner\_id → people, token, current\_task\_id → tasks, now\_doing, last\_seen |
| tasks | id, project\_id, title, assignee\_id → people, agent\_id → agents, status, updated\_at |
| questions | id, task\_id, agent\_id, text, options (list of quick replies), answer, answered\_by → people, answered\_at |
| events | id, project\_id, type, actor, payload (JSON), created\_at |

Enum values are spelled the same in Postgres, Pydantic and TypeScript. Task status: `up_next`, `in_progress`, `needs_input`, `done`. Event type: `client_request`, `task_created`, `task_assigned`, `status_changed`, `agent_update`, `question`, `answer`. Agent kind: `claude_code`, `opencode`, `grok_build`, `mock`.

**FastAPI REST endpoints (used by the UI)**

| Endpoint | Purpose |
| --- | --- |
| `GET /projects/{id}` | Everything the project view shows: client request, tasks, agents, open questions |
| `POST /projects/{id}/tasks` | Create a task |
| `PATCH /tasks/{id}` | Assign a person and agent, or change status |
| `POST /questions/{id}/answer` | Answer an agent’s question |

The UI reads live changes and who is online directly from Supabase Realtime, so it needs no polling endpoint.

**FastMCP tools (used by the agents)**

| Tool | What it does | Returns |
| --- | --- | --- |
| `get_my_task` | Reads the task assigned to this agent, with the client request | The task, or none |
| `set_status` | Moves the task to `up_next`, `in_progress`, `needs_input` or `done` | The updated task |
| `report_progress` | Sets the agent’s “doing right now” line | OK |
| `ask_question` | Takes the question and its quick-reply options, creates a `questions` row and sets the task to `needs_input`. Called again with `question_id`, it keeps waiting on the same question instead of creating a new one | The answer, or “call again” with the `question_id` after about 25 s |
| `finish_task` | Marks the task `done` with a short summary | OK |
| `wait_for_next_task` | Waits for a new task assigned to this agent | The next task, or “call again” after about 25 s |

Every tool call also writes a row to `events`, which Realtime pushes to every browser.

## Task list

Four people work in four lanes: UI, Backend, MCP server, and Agents & demo. Each lane owns its own folders and builds against stubs and the mock agent first, so nobody waits on anyone. The lanes come together at four sync points, each with one end-to-end check that must pass before anyone moves on.

1. **Contract**, all four together. Ends at Sync 1: the contract is merged and every lane runs main.
2. **Build in parallel.** Ends at Sync 2: the full Lindenhof loop runs with the mock agent on two laptops.
3. **One real agent.** Ends at Sync 3: OpenCode asks Sara and continues after her answer.
4. **Demo.** Ends at Sync 4: code frozen, rehearsed twice, backup video recorded.

### How we stay in sync

Each lane owns its own folders, and one shared contract file is the only place where lanes meet in code.

```text
repo/
  web/                  UI lane (Next.js)
    lib/api-types.ts    generated from FastAPI's OpenAPI, never edited by hand
  api/
    app/
      schemas.py        THE CONTRACT: Pydantic models and enums (shared)
      db.py             Backend lane: every read and write to Supabase
      routes.py         Backend lane: REST endpoints
      main.py           Backend lane: the FastAPI app, mounts /mcp
    mcp/
      tools.py          MCP lane: FastMCP tools, which only call db.py
  supabase/
    migrations/         Backend lane: tables, enums, Realtime
    seed.sql            Backend lane: the Lindenhof demo data
  agents/               Agents & demo lane: mock agent, agent prompt, MCP configs
  scripts/              reset and type generation
  .env.example          every variable, and which part uses it
```

**Rules**

1. **One owner per folder.** Edit only your own folders. If you need a change elsewhere, ask the owner or pair on it for a few minutes.
2. **The contract is `schemas.py` plus the migration.** A change to either is one pull request that updates the schema, the migration and the generated types together. Announce it in the team chat before merging. No silent renames.
3. **All database access goes through `db.py`.** REST routes and MCP tools both call it, so a status change writes the same `events` row whoever made it. The MCP lane writes no SQL of its own.
4. **Types are generated, never written by hand.** After any schema change, run the type generation script and commit the result. The UI never redeclares an API type.
5. **Stubs from the start.** Right after Sync 1, `GET /projects/{id}` returns the seed and every MCP tool returns a fixed answer. The UI and the mock agent build against these while the real logic is written behind the same signatures.
6. **`main` always runs.** One short branch per task, small pull requests, merged at least every hour. Pull `main` before starting each task.
7. **One way to run it.** Each person copies `.env.example` to their own `.env`. The README has three commands: start the API, start the web app, run the mock agent. The Supabase service key lives only in the API’s `.env`.
8. **Short check-ins.** Five minutes every hour: what merged, what is blocked, and any contract change coming.

A task is done when it is merged to `main`, works against the seed, and the end-to-end check below still passes.

### Hand-offs between lanes

These are the only points where one lane waits on another. If a hand-off is late, the receiving lane keeps working against the stub and says so at the check-in.

| From | To | What | Needed by |
| --- | --- | --- | --- |
| All four | Everyone | `schemas.py`, the migration, generated TS types, repo skeleton, `.env.example`, README | Sync 1 |
| Backend | UI | `GET /projects/{id}` returning the seed (a stub is fine) | Sync 1 |
| Backend | MCP | `db.py` function signatures, stubbed: `get_task_for_agent`, `set_task_status`, `set_now_doing`, `create_question`, `get_question`, `answer_question`, `next_task_for_agent`, `add_event`, `touch_agent` | Sync 1 |
| MCP | Agents & demo | `/mcp` running with all six tools stubbed and one token per seeded agent | Early in phase 2 |
| Backend | Everyone | Reset script that restores the seed | Middle of phase 2 |
| Backend | UI | Realtime on `tasks`, `agents`, `questions` and `events`, and the Presence channel `project:<id>` | Sync 2 |
| Backend | MCP | `db.py` functions working against Supabase | Sync 2 |
| MCP | Agents & demo | All six tools working through `db.py` | Sync 2 |
| UI | Everyone | Question card that posts to `POST /questions/{id}/answer` | Sync 2 |
| Agents & demo | Everyone | Mock agent that plays the whole Lindenhof story | Sync 2 |
| Agents & demo | MCP | Agent prompt and MCP config for OpenCode | Sync 3 |

### Sync points and the end-to-end check

At each sync point, everyone merges to `main`, pulls, and runs the same check together. Nobody starts the next phase until it passes.

| Sync point | What must work | Then |
| --- | --- | --- |
| Sync 1 — contract | On every laptop: the API starts, the web page shows the seeded project, and the mock agent connects to `/mcp` and gets a stubbed task | Split into lanes |
| Sync 2 — mock loop | The end-to-end check passes on two laptops with mock agents | Pick and connect the real agent |
| Sync 3 — real agent | The check passes with OpenCode as Sara’s agent and mocks for the others | Stop adding features |
| Sync 4 — demo freeze | A full demo run from a fresh reset, with no fixes needed; after this only bug fixes are merged | Demo |

**End-to-end check (the Lindenhof loop).** The Agents & demo lane leads it and notes anything that breaks.

1. Run the reset script.
2. Open the project on two laptops, one as Sara and one as Tom. Each sees the other online.
3. The board shows the four seeded tasks with the right person, agent and status.
4. Start the agents: mocks for Lena, Tom and Sara (from Sync 3, OpenCode for Sara).
5. Tom’s agent reports progress. Its “doing right now” line changes on both screens within a few seconds.
6. Sara’s agent asks the repair-request question. The task moves to needs input and the card appears on both screens.
7. Sara taps “Only forward to the caretaker”. The card disappears on both screens, and the task goes to in progress, then done.
8. Tom assigns “Test with 50 real tenant emails” to Lena’s agent. Lena’s waiting agent picks it up, and the task moves to in progress.
9. Close one laptop’s tab. The other laptop shows that person offline.

### Phase 1 — Contract (all four, together)

One person types while the others decide. Everything here ends up in `schemas.py`, the migration and the README.

- [ ] **Agree the screens.** One project page with four areas: client request, task board, agent panel, open question cards. Plus a “new task” dialog and a “who are you?” picker (Lena, Tom or Sara).
- [ ] **Define the response shape for each screen.** `ProjectView` = project + people + agents + tasks + open questions, one call. Write it as Pydantic models: `Project`, `Person`, `Agent`, `Task`, `Question`, `Event`.
- [ ] **Fix the enums** exactly as written in the data model section, so Postgres, Pydantic and TypeScript match.
- [ ] **Write the request bodies.** `CreateTask` (title, assignee\_id, agent\_id), `UpdateTask` (assignee\_id, agent\_id, status, all optional), `AnswerQuestion` (answer, answered\_by).
- [ ] **Write the MCP tool signatures** as typed Python functions with docstrings, bodies left as stubs.
- [ ] **Write the `db.py` function signatures** from the hand-offs table, bodies left as stubs.
- [ ] **Design the Supabase tables last,** shaped by the schemas, and write the first migration and the seed.
- [ ] **Set up the repo skeleton,** `.env.example`, README with the three run commands, and the type generation script.
- [ ] **Generate the TS types and merge everything to `main`.** Every person pulls and runs the Sync 1 check.

### UI lane — Next.js (owns `web/`)

The UI never talks to Postgres directly for writes: it reads `GET /projects/{id}`, writes through the REST API, and listens to Realtime to know when to read again.

**Phase 2 — build against the stub**

- [ ] **App skeleton.** Next.js App Router, TypeScript, Tailwind. Add `web/lib/api.ts`, a small typed client over the generated types, and `web/lib/supabase.ts`, a browser client with the anon key.
  - Done when the page shows the seeded project from `GET /projects/{id}`.
- [ ] **“Who are you?” picker.** Choose Lena, Tom or Sara; keep the choice in the browser. It is used for presence and for `answered_by`.
- [ ] **Project page layout.** Client request at the top, then the task board, the agent panel and the open question cards.
- [ ] **Task board.** Four columns by status. Each card shows title, person, agent kind and status. A `needs_input` card stands out and says “Needs input from Sara”.
- [ ] **Agent panel.** One row per agent: kind, owner, current task, “doing right now”, and an online dot from `last_seen`.
- [ ] **Question card.** The question, one button per quick-reply option, and a text field. Sends `POST /questions/{id}/answer` with the current person as `answered_by`.
- [ ] **New task and assign.** A dialog that sends `POST /projects/{id}/tasks`; person and agent dropdowns on each card send `PATCH /tasks/{id}`.
- [ ] **Live updates.** Subscribe to changes on `tasks`, `agents`, `questions` and `events` for this project. On any change, read `GET /projects/{id}` again instead of patching local state: simpler, and every laptop ends up identical.
- [ ] **Presence.** Join the channel `project:<id>` with the person’s name and show who is online.

**Phase 3 — integrate**

- [ ] **Two-laptop test.** Same state on both, presence dots correct, an answer on one laptop clears the card on the other.
- [ ] **Loading, empty and error states,** including “API not reachable”.

**Phase 4 — demo**

- [ ] **Polish for the story.** Client request clearly on top; Sara’s question card large and obvious; status colours readable on a projector.

### Backend lane — FastAPI + Supabase (owns `api/app/` except `schemas.py`, plus `supabase/` and `scripts/`)

The Backend lane owns the single path into the database. Every write, from the UI or an agent, goes through `db.py` and leaves an `events` row.

**Phase 2 — build**

- [ ] **Supabase project and migration.** Tables and enums from the data model; Realtime switched on for `tasks`, `agents`, `questions` and `events`.
- [ ] **Seed.** Hausverwaltung Lindenhof and its client request; Lena, Tom, Sara; four agents (Grok Build for Lena, Claude Code for Tom, OpenCode for Sara, plus a spare mock), each with a token; the four tasks with their statuses; OpenCode’s open question with the options “Write a reply draft” and “Only forward to the caretaker”.
- [ ] **Reset script.** Deletes everything and re-runs the seed. Safe to run any number of times.
- [ ] **`db.py`.** Fill in the stubbed functions. Each write also calls `add_event` with the right event type, in the same place, so REST and MCP behave the same.
  - Done when the MCP lane can swap its stubs for real calls without changing a signature.
- [ ] **REST endpoints.** The four endpoints, request and response bodies from `schemas.py`, CORS for the web app’s address.
  - `POST /questions/{id}/answer` sets the answer, moves the task back to `in_progress` and writes an `answer` event.
- [ ] **Agent tokens.** `agent_from_token(token)` in `db.py`; unknown token means refuse.
- [ ] **Type generation.** The script fetches FastAPI’s OpenAPI schema and writes `web/lib/api-types.ts`.

**Phase 3 — integrate**

- [ ] **Realtime under load.** Three browsers and three agents at once; every screen updates within a few seconds.
- [ ] **Keys.** The service key only in the API’s `.env`; the browser only reads and subscribes with the anon key.
- [ ] **Online state for agents.** Treat an agent as offline when `last_seen` is older than about a minute, and include that in `ProjectView`.

**Phase 4 — demo**

- [ ] **Reset and re-seed** right before going on stage.

### MCP lane — FastMCP (owns `api/mcp/`)

The tools are thin: they work out which agent is calling, call `db.py`, and return a Pydantic model from `schemas.py`.

**Phase 2 — build**

- [ ] **Mount FastMCP in the FastAPI app at `/mcp`.** Pass the MCP app’s lifespan to `FastAPI(...)`, or the MCP sessions do not start.
- [ ] **Stub all six tools first** with fixed answers that match the contract, so the mock agent can be written straight away.
  - Done when the mock agent can call every tool and get a typed answer.
- [ ] **Agent identity.** Each agent sends its token with every request; resolve it with `agent_from_token` and refuse unknown tokens. Every call also runs `touch_agent`, which updates `last_seen`.
- [ ] **`get_my_task`, `set_status`, `report_progress`, `finish_task`** on top of `db.py`.
- [ ] **`ask_question`.** First call: `create_question`, set the task to `needs_input`. Then check the question every 1–2 s for up to about 25 s. Answered: return the answer. Not yet: return “call again” with the `question_id`. A call that passes `question_id` only keeps waiting, so a question is never created twice.
- [ ] **`wait_for_next_task`.** The same waiting pattern, using `next_task_for_agent`.
- [ ] **Tool descriptions written for the agent.** Each docstring says when to call the tool and what to do with its answer, for example “If the result says call again, call this tool again with the same question\_id.”

**Phase 3 — integrate**

- [ ] **Connect OpenCode on Sara’s task** together with the Agents & demo lane.
- [ ] **Tune until the agent behaves.** Reword descriptions until it reports progress often, asks instead of guessing, and keeps calling “call again” tools.
- [ ] **Timeouts and reconnects.** An agent that drops and reconnects keeps its identity and its open question.

**Phase 4 — demo**

- [ ] **Network check.** The MCP URL works on the venue network from every laptop that runs an agent.

### Agents & demo lane (owns `agents/`, leads the end-to-end check)

This lane makes the agents behave like real team members and makes sure all the parts meet at every sync point.

**Phase 2 — build**

- [ ] **Mock agent.** A Python script that connects to `/mcp` with one agent’s token and plays its part of the Lindenhof story with short pauses:
  - Tom’s agent: `get_my_task`, then `report_progress` every few seconds (“Reading 12 sample emails”, “Writing the sorting rules”).
  - Sara’s agent: some progress, then `ask_question` with the repair-request question and its two options; keeps calling again until answered; continues and finishes.
  - Lena’s agent: finished, sitting in `wait_for_next_task` until someone assigns it a task.
  - One command starts all three. A speed setting makes rehearsals faster.
- [ ] **Agent prompt** in `agents/AGENT_PROMPT.md`: call `get_my_task` first, `report_progress` every few steps, `ask_question` instead of guessing, `finish_task` at the end, then `wait_for_next_task`; always call again when told to.
- [ ] **MCP configs** in `agents/`: one for Claude Code and Grok Build (both read `.mcp.json`), one for OpenCode. Each has the `/mcp` URL and its agent’s token.
- [ ] **Run the end-to-end check at Sync 2** and report what broke, lane by lane.

**Phase 3 — integrate**

- [ ] **Real OpenCode on Sara’s task,** “Reply drafts from the knowledge base”, in a small sample repo, with the agent prompt and config. Mocks keep playing Lena’s and Tom’s agents.
- [ ] **Run the end-to-end check at Sync 3** with the real agent.

**Phase 4 — demo**

- [ ] **Demo script.** Who stands at which laptop, who clicks what, in what order, and what to say at each step.
- [ ] **Rehearse twice** from a fresh reset; this is the Sync 4 check.
- [ ] **Record a backup video** of the full loop in case the network fails on stage.

## Open questions

- [ ] Who takes which lane: UI, Backend, MCP server, Agents & demo?
- [ ] How many hours until the demo? This sets the timebox for each phase.
- [ ] Which real agent do we connect first: OpenCode (Sara’s task in the scenario), Claude Code or Grok Build?
