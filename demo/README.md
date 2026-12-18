# Demo agents (Pydantic AI)

Three Pydantic AI agents that work the Lindenhof project through the real
Beyond the Terminal MCP server, so the board shows live progress, questions
and finished tasks. They don't write any code. "Work" is a `work_on` tool that
only sleeps.

| Agent | Token | Seeded task | Asks the team |
|---|---|---|---|
| Claude Code (Tom) | `claude-code-tom` | Sort incoming tenant emails | Heating failures: urgent category or normal repair? |
| OpenCode (Sara) | `sara-opencode` | Reply drafts from the knowledge base | Repair requests: draft or forward? (the seeded open question) |
| Grok Build (Lena) | `grok-build-lena` | Waits until "Test with 50 real tenant emails" is assigned | Mixed repair and rent emails: which group wins? |

The agents, tokens and tasks come from the Supabase seed. The plans, lines and
findings are in `personas.py`.

## How it works

- Each agent is a `pydantic_ai.Agent` with an `MCPToolset` pointed at
  `MCP_URL` (default `http://localhost:8000/mcp`), with the agent's bearer token.
- By default the model is a scripted `FunctionModel` (`brain.py`). It needs no
  API key and behaves the same on every run, but it still reads every real tool
  result (`next_action`, `status`, `question_id`, `team_notes`).
- With `--model`, a real LLM drives the same tools and gets the playbooks in
  its instructions.
- Team notes sent from the UI show up as "Following the team note: …".
- After `finish_task` each agent calls `wait_for_next_task`. Assign it a task in
  the UI and it picks the task up. Unknown task titles get a generic plan.

## Run

Start the API, then reset the seed:

```bash
cd backend
uv run uvicorn app.main:app --reload --port 8000
.venv/bin/python ../scripts/reset.py
```

From `demo/`:

```bash
uv run python run_agents.py              # Tom, Sara and Lena at demo pace
uv run python run_agents.py --speed 3    # rehearsal
uv run python run_agents.py --only lena --only sara
uv run python run_agents.py --once       # stop each agent after one task
XAI_API_KEY=... uv run python run_agents.py --model xai:grok-4-1-fast-non-reasoning
```

## In the room

1. Tom plans and starts reporting. Send him a note from the UI and he confirms it.
2. Sara picks up the seeded repair question and waits. Answer it in the UI.
3. Tom asks about heating failures. Answer it.
4. Assign "Test with 50 real tenant emails" to Lena's agent. She was waiting, and starts.
5. Lena asks about mixed emails. Answer it. All three finish with a summary.

`ask_question` and `wait_for_next_task` wait about 25 seconds per call. That
wait does not get shorter with `--speed`.
