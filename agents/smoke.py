"""Call the agent tools as Sara's OpenCode agent, then with a bad token.

Run the API first. MCP_URL defaults to http://localhost:8000/mcp.
There is no seeded token in this repo. The current stub accepts any non-empty
token as Sara, so the unknown-token check fails until db.agent_from_token
rejects unknown tokens.
"""

import asyncio
import os
import sys

from fastmcp import Client

MCP_URL = os.environ.get("MCP_URL", "http://localhost:8000/mcp")
SARA_TOKEN = os.environ.get("AGENT_TOKEN", "sara-opencode")
WRONG_TOKEN = "not-a-real-token"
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


async def _run(token: str) -> None:
    async with Client(MCP_URL, auth=token, timeout=70) as client:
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

        again = _data(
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
                    "question_id": question_id,
                },
                timeout=40,
            )
        )
        print(
            f"ask_question again: status={again.get('status')} "
            f"next_action={again.get('next_action')}"
        )
        if again.get("status") not in {"call_again", "answered"}:
            _fail(f"second ask_question returned {again.get('status')}")
        if again.get("status") == "call_again" and again.get("question_id") != question_id:
            _fail("second ask_question changed the question_id")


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
