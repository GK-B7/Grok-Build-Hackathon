"""Call the agent tools as Lena, then as Sara, then with a bad token.

Run the API first. MCP_URL defaults to http://localhost:8000/mcp.
Seeded tokens: grok-build-lena and sara-opencode. Any other token is unknown.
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
LENA_TOKEN = "grok-build-lena"
WRONG_TOKEN = "not-a-real-token"
PROJECT_ID = "00000000-0000-0000-0000-000000000001"
LENA_ID = "00000000-0000-0000-0000-000000000011"
SARA_ID = "00000000-0000-0000-0000-000000000013"
GROK_ID = "00000000-0000-0000-0000-000000000021"
AGENT_ID = "00000000-0000-0000-0000-000000000023"
DRAFTS_TASK_ID = "00000000-0000-0000-0000-000000000033"
UP_NEXT_TASK_ID = "00000000-0000-0000-0000-000000000034"
SARA_PLAN = [
    "Read the knowledge base",
    "Draft replies for repair requests",
    "Ask Sara when a rule is missing",
]
PROGRESS_STEP = "Writing reply templates for repair requests"
PROGRESS_DETAIL = "Repair requests need Sara's decision before a draft can promise a date."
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


def _rest(method: str, path: str, body: dict | None = None) -> dict:
    request = urllib.request.Request(
        f"{API_URL}{path}",
        data=None if body is None else json.dumps(body).encode(),
        method=method,
        headers={} if body is None else {"content-type": "application/json"},
    )
    with urllib.request.urlopen(request) as response:
        return json.load(response)


def _project() -> dict:
    return _rest("GET", f"/projects/{PROJECT_ID}")


def _by_id(rows: list, row_id: str) -> dict:
    for row in rows:
        if row.get("id") == row_id:
            return row
    _fail(f"{row_id} missing from the project view")


async def _rest_later(delay: float, method: str, path: str, body: dict | None = None) -> dict:
    await asyncio.sleep(delay)
    return await asyncio.to_thread(_rest, method, path, body)


async def _lena() -> None:
    created = await asyncio.to_thread(
        _rest,
        "POST",
        f"/projects/{PROJECT_ID}/tasks",
        {
            "title": "Test with 50 real tenant emails",
            "assignee_id": LENA_ID,
            "agent_id": GROK_ID,
        },
    )
    task_id = created["id"]
    async with Client(MCP_URL, auth=LENA_TOKEN, timeout=60) as client:
        mine = _data(await client.call_tool("get_my_task", {}, timeout=30))
        task = mine.get("task") or {}
        print(
            f"lena get_my_task: status={task.get('status', 'none')} "
            f"next_action={mine.get('next_action')}"
        )
        if task.get("id") != task_id or task.get("status") != "in_progress":
            _fail(f"expected {task_id} in progress, got {task}")
    view = await asyncio.to_thread(_project)
    started = any(
        event.get("type") == "status_changed"
        and event.get("task_id") == task_id
        and (event.get("payload") or {}).get("from") == "up_next"
        and (event.get("payload") or {}).get("to") == "in_progress"
        for event in view.get("recent_events") or []
    )
    if not started:
        _fail("no status_changed event from up_next to in_progress")


async def _run(token: str) -> None:
    async with Client(MCP_URL, auth=token, timeout=180) as client:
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
                {"steps": SARA_PLAN},
                timeout=30,
            )
        )
        print(f"share_plan: status={plan.get('ok')} next_action={plan.get('next_action')}")
        if plan.get("ok") is not True:
            _fail("share_plan did not return ok")
        view = await asyncio.to_thread(_project)
        sara = _by_id(view["agents"], AGENT_ID)
        if not any((event.get("payload") or {}).get("plan") == SARA_PLAN for event in sara.get("recent_updates") or []):
            _fail(f"share_plan did not write the plan event: {sara.get('recent_updates')}")

        progress = _data(
            await client.call_tool(
                "report_progress",
                {
                    "step": PROGRESS_STEP,
                    "detail": PROGRESS_DETAIL,
                    "plan_step": 2,
                },
                timeout=30,
            )
        )
        print(f"report_progress: status=n/a next_action={progress.get('next_action')}")
        if not progress.get("next_action"):
            _fail("report_progress returned no next_action")
        view = await asyncio.to_thread(_project)
        sara = _by_id(view["agents"], AGENT_ID)
        recorded = any(
            (event.get("payload") or {}).get("step") == PROGRESS_STEP
            and (event.get("payload") or {}).get("detail") == PROGRESS_DETAIL
            and (event.get("payload") or {}).get("plan_step") == 2
            for event in sara.get("recent_updates") or []
        )
        if not recorded:
            _fail(f"progress missing from recent_updates: {sara.get('recent_updates')}")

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
        if answer.get("question_id") != question_id:
            _fail(f"second ask_question changed the question_id to {answer.get('question_id')}")
        if elapsed > 8:
            _fail(f"answer took {elapsed:.1f}s, expected about 5s")
        view = await asyncio.to_thread(_project)
        drafts = _by_id(view["tasks"], DRAFTS_TASK_ID)
        if drafts.get("status") != "in_progress":
            _fail(f"task after the answer is {drafts.get('status')}, expected in_progress")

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
        view = await asyncio.to_thread(_project)
        sara = _by_id(view["agents"], AGENT_ID)
        delivered_note = next(
            (
                note
                for note in sara.get("recent_notes") or []
                if note.get("text") == "Keep replies under 120 words"
            ),
            None,
        )
        if delivered_note is None or not delivered_note.get("delivered_at"):
            _fail(f"note was not delivered in recent_notes: {sara.get('recent_notes')}")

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

        created = await asyncio.to_thread(
            _rest,
            "POST",
            f"/projects/{PROJECT_ID}/tasks",
            {"title": "Check the mailbox again", "assignee_id": SARA_ID},
        )
        started = time.monotonic()
        waited, _assigned = await asyncio.gather(
            client.call_tool("wait_for_next_task", {}, timeout=40),
            _rest_later(
                3,
                "PATCH",
                f"/tasks/{created['id']}",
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
    await _lena()
    await _run(SARA_TOKEN)
    await _wrong_token()
    print("smoke ok")


if __name__ == "__main__":
    asyncio.run(main())
