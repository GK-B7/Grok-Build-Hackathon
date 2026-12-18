# Demo script

Two laptops, one project. Reset the seed before you start. The API is on port 8000 and the web app is on port 3000. The project id is `00000000-0000-0000-0000-000000000001`.

Tom stands at laptop A, signed in as Tom. Sara stands at laptop B, signed in as Sara. Lena's Grok Build agent runs on laptop A. Tom's Claude Code stand-in and Sara's OpenCode stand-in run from the dummy-agent command unless you swap Sara for real OpenCode.

## Before anyone talks

1. Run `scripts/reset.py` from `backend` with that folder's `.venv` Python.
2. Open the project on both laptops. Say: "This is one project. Both screens are the same board."
3. Point at the four tasks: mailbox done, sorting in progress, reply drafts need Sara, the test is up next.
4. Point at who is online.

## Dummy agents

On one machine, from `backend`:

```bash
.venv/bin/python ../agents/mock_agent.py
```

Use `--speed 4` in rehearsal. Sara's question still waits inside the tool for up to 25 seconds at a time. That wait does not get shorter.

## What to say, in order

1. Tom's line changes to "Reading 12 sample emails", then "Writing the sorting rules". Say: "Tom's agent is reporting on its own. Both laptops see it."
2. Sara's card appears: repair requests, write a draft or only forward them. Say: "The agent stopped instead of guessing."
3. Sara taps "Only forward to the caretaker" on laptop B. The card goes away on both screens and the task returns to in progress, then done.
4. On laptop A, assign "Test with 50 real tenant emails" to Lena and her Grok Build agent. Say: "Lena's agent was waiting." Her line becomes "Reading the 50 tenant emails" and the task moves to in progress.
5. Close laptop B. Laptop A shows Sara offline.

Copy `agents/claude-code.mcp.json` to `.mcp.json` for Tom's Claude Code, and `agents/grok-build.mcp.json` to `.mcp.json` for Lena's Grok Build. Both clients read that file. Sara's OpenCode reads `opencode.json`.

## Real OpenCode instead of Sara's dummy

Leave Tom and Lena on the dummy command (`--only tom` and `--only lena` in two terminals). On Sara's laptop, open `agents/sample`, copy `agents/opencode.json` into that folder, and copy `agents/AGENT_PROMPT.md` into the OpenCode instructions. Her token is `sara-opencode`. She still works the reply-drafts task. The click in step 3 is the same.

## If the room network fails

The backup is a recording of this same order from a fresh reset.
