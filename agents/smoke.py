"""Call the agent tools as Sara's OpenCode agent, then with a bad token.

Run the API first. MCP_URL defaults to http://localhost:8000/mcp.
Sara's seeded token is sara-opencode. Any other token is unknown.
"""

import asyncio
import json
import os
import sys
import time
import urllib.request

from fastmcp import Client

MCP_URL = os.environ.get("MCP_URL", "http://localhost:8000/mcp")
API_URL = MCP_URL.removesuffix("/").removesuffix("/mcp")
SARA_TOKEN = os.environ.get("AGENT_TOKEN", "sara-opencode")
WRONG_TOKEN = "not-a-real-token"
SARA_ID = "00000000-0000-0000-0000-000000000013"
AGENT_ID = "00000000-0000-0000-0000-000000000023"
UP_NEXT_TASK_ID = "00000000-0000-0000-0000-000000000034"
EXPECTED_TOOLS = {
    "get_my_task",
    "share_plan",
    "report_progress",
    "ask_question",
    "finish_task",
    "wait_for_next_task",
}


def _data(result) -> dict:
    payload = result.structured_content
    if not isinstance(payload, dict):
        raise SystemExit(f"tool returned no structured result: {result}")
    return payload


def _fail(message: str) -> None:
    print(f"FAIL: {message}", file=sys.stderr)
    raise SystemExit(1)


def _rest(method: str, path: str, body: dict) -> dict:
    request = urllib.request.Request(
        f"{API_URL}{path}",
        data=json.dumps(body).encode(),
        method=method,
        headers={"content-type": "application/json"},
    )
    with urllib.request.urlopen(request) as response:
        return json.load(response)


async def _rest_later(delay: float, method: str, path: str, body: dict) -> dict:
    await asyncio.sleep(delay)
    return await asyncio.to_thread(_rest, method, path, body)


async def _run(token: str) -> None:
    async with Client(MCP_URL, auth=token, timeout=120) as client:
        tools = await client.list_tools()
        names = {tool.name for tool in tools}
        print("tools:", ", ".join(sorted(names)))
        if names != EXPECTED_TOOLS:
            _fail(f"expected {sorted(EXPECTED_TOOLS)}, got {sorted(names)}")

        mine = _data(await client.call_tool("get_my_task", {}, timeout=30))
        task = mine.get("task") or {}
        print(
            f"get_my_task: status={task.get('status', 'none')} "
            f"next_action={mine.get('next_action')}"
        )
        if task.get("status") is None:
            _fail("get_my_task returned no task")

        plan = _data(
            await client.call_tool(
                "share_plan",
                {
                    "steps": [
                        "Read the knowledge base",
                        "Draft replies for repair requests",
                        "Ask Sara when a rule is missing",
                    ]
                },
                timeout=30,
            )
        )
        print(f"share_plan: status={plan.get('ok')} next_action={plan.get('next_action')}")
        if plan.get("ok") is not True:
            _fail("share_plan did not return ok")

        progress = _data(
            await client.call_tool(
                "report_progress",
                {
                    "step": "Writing reply templates for repair requests",
                    "detail": "Repair requests need Sara's decision before a draft can promise a date.",
                    "plan_step": 1,
                },
                timeout=30,
            )
        )
        print(f"report_progress: status=n/a next_action={progress.get('next_action')}")
        if not progress.get("next_action"):
            _fail("report_progress returned no next_action")

        asked = _data(
            await client.call_tool(
                "ask_question",
                {
                    "question": (
                        "Repair requests: write a reply draft, "
                        "or only forward them to the caretaker?"
                    ),
                    "options": [
                        "Write a reply draft",
                        "Only forward to the caretaker",
                    ],
                },
                timeout=40,
            )
        )
        print(
            f"ask_question: status={asked.get('status')} "
            f"next_action={asked.get('next_action')}"
        )
        question_id = asked.get("question_id")
        if asked.get("status") != "call_again" or not question_id:
            _fail("first ask_question did not return call_again with a question_id")

        started = time.monotonic()
        answered, _posted = await asyncio.gather(
            client.call_tool(
                "ask_question",
                {
                    "question": (
                        "Repair requests: write a reply draft, "
                        "or only forward them to the caretaker?"
                    ),
                    "options": [
                        "Write a reply draft",
                        "Only forward to the caretaker",
                    ],
                    "question_id": question_id,
                },
                timeout=40,
            ),
            _rest_later(
                3,
                "POST",
                f"/questions/{question_id}/answer",
                {
                    "answer": "Only forward to the caretaker",
                    "answered_by": SARA_ID,
                },
            ),
        )
        elapsed = time.monotonic() - started
        answer = _data(answered)
        print(
            f"ask_question answered: status={answer.get('status')} "
            f"next_action={answer.get('next_action')} elapsed={elapsed:.1f}s"
        )
        if answer.get("status") != "answered" or answer.get("answer") != "Only forward to the caretaker":
            _fail(f"expected the caretaker answer, got {answer}")
        if elapsed > 8:
            _fail(f"answer took {elapsed:.1f}s, expected about 5s")

        await asyncio.to_thread(
            _rest,
            "POST",
            f"/agents/{AGENT_ID}/notes",
            {"text": "Keep replies under 120 words", "author_id": SARA_ID},
        )
        with_note = _data(
            await client.call_tool(
                "report_progress",
                {
                    "step": "Shortening the reply drafts",
                    "detail": "Sara asked for replies under 120 words.",
                    "plan_step": 2,
                },
                timeout=30,
            )
        )
        note_texts = [note.get("text") for note in with_note.get("team_notes") or []]
        print(
            f"report_progress with note: status=n/a "
            f"next_action={with_note.get('next_action')} team_notes={note_texts}"
        )
        if "Keep replies under 120 words" not in note_texts:
            _fail(f"team_notes did not include the new note: {note_texts}")

        delivered = _data(
            await client.call_tool(
                "report_progress",
                {
                    "step": "Confirming Sara's note",
                    "detail": "Replies will stay under 120 words.",
                    "plan_step": 2,
                },
                timeout=30,
            )
        )
        print(
            f"report_progress after delivery: status=n/a "
            f"next_action={delivered.get('next_action')} "
            f"team_notes={delivered.get('team_notes')}"
        )
        if delivered.get("team_notes"):
            _fail(f"delivered note came back: {delivered.get('team_notes')}")

        finished = _data(
            await client.call_tool(
                "finish_task",
                {
                    "summary": (
                        "Reply drafts now forward repair requests to the caretaker "
                        "and stay under 120 words."
                    )
                },
                timeout=30,
            )
        )
        print(
            f"finish_task: status={finished.get('ok')} "
            f"next_action={finished.get('next_action')}"
        )
        if "wait_for_next_task" not in (finished.get("next_action") or ""):
            _fail("finish_task next_action does not point to wait_for_next_task")
        after = _data(await client.call_tool("get_my_task", {}, timeout=30))
        after_status = (after.get("task") or {}).get("status")
        print(
            f"task after finish: status={after_status} "
            f"next_action={after.get('next_action')}"
        )
        if after.get("task") is not None:
            _fail(f"finished task is still current: {after.get('task')}")
        if "wait_for_next_task" not in (after.get("next_action") or ""):
            _fail("get_my_task after finish does not point to wait_for_next_task")

        started = time.monotonic()
        waited, _assigned = await asyncio.gather(
            client.call_tool("wait_for_next_task", {}, timeout=40),
            _rest_later(
                3,
                "PATCH",
                f"/tasks/{UP_NEXT_TASK_ID}",
                {"assignee_id": SARA_ID, "agent_id": AGENT_ID},
            ),
        )
        elapsed = time.monotonic() - started
        nxt = _data(waited)
        print(
            f"wait_for_next_task: status={nxt.get('status')} "
            f"next_action={nxt.get('next_action')} elapsed={elapsed:.1f}s"
        )
        if nxt.get("status") != "assigned":
            _fail(f"expected assigned, got {nxt.get('status')}")


async def _wrong_token() -> None:
    try:
        async with Client(MCP_URL, auth=WRONG_TOKEN, timeout=30) as client:
            await client.call_tool("get_my_task", {}, timeout=30)
    except Exception as exc:
        message = str(exc)
        print(f"wrong token: {message}")
        if "Unknown agent token" not in message:
            _fail("wrong token did not return Unknown agent token")
        return
    _fail("wrong token was accepted")


async def main() -> None:
    await _run(SARA_TOKEN)
    await _wrong_token()
    print("smoke ok")


if __name__ == "__main__":
    asyncio.run(main())
