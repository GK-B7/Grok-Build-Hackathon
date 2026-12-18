"""Dummy agents for the Lindenhof demo.

They connect to the MCP server with the seeded tokens and call the real tools.
Tom reports progress. Sara asks the repair-request question and waits for the
UI answer. Lena waits until that test task is assigned, then starts it.

Run the API first:

    cd backend
    .venv/bin/python ../agents/mock_agent.py
    .venv/bin/python ../agents/mock_agent.py --speed 4
"""

import argparse
import asyncio
import os
import re
import sys

from fastmcp import Client

MCP_URL = os.environ.get("MCP_URL", "http://localhost:8000/mcp")
QUESTION_ID = re.compile(
    r"question_id=([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})"
)
REPAIR_QUESTION = (
    "Repair requests: write a reply draft, or only forward them to the caretaker?"
)
REPAIR_OPTIONS = ["Write a reply draft", "Only forward to the caretaker"]

TOKENS = {
    "tom": "claude-code-tom",
    "sara": "sara-opencode",
    "lena": "grok-build-lena",
}


def _data(result) -> dict:
    payload = result.structured_content
    if not isinstance(payload, dict):
        raise RuntimeError(f"tool returned no structured result: {result}")
    return payload


def _pause(speed: float) -> float:
    return 4 / speed


def _say(name: str, message: str) -> None:
    print(f"{name}: {message}", flush=True)


async def _call(client: Client, name: str, arguments: dict | None = None) -> dict:
    result = await client.call_tool(name, arguments or {}, timeout=70)
    return _data(result)


async def tom(speed: float) -> None:
    async with Client(MCP_URL, auth=TOKENS["tom"], timeout=120) as client:
        mine = await _call(client, "get_my_task")
        task = mine.get("task") or {}
        _say("tom", f"task={task.get('title', 'none')} status={task.get('status', 'none')}")
        if not task:
            raise RuntimeError("Tom has no task. Reset the seed and start again.")
        await _call(
            client,
            "share_plan",
            {
                "steps": [
                    "Read the sample tenant emails",
                    "Write the sorting rules",
                    "Check the rules against the samples",
                ]
            },
        )
        lines = [
            ("Reading 12 sample emails", "Looking at the tenant mail Tom was given.", 1),
            ("Writing the sorting rules", "Turning the samples into rules the team can see.", 2),
        ]
        step = 0
        while True:
            text, detail, plan_step = lines[step % len(lines)]
            await _call(
                client,
                "report_progress",
                {"step": text, "detail": detail, "plan_step": plan_step},
            )
            _say("tom", text)
            step += 1
            await asyncio.sleep(_pause(speed))


async def sara(speed: float) -> None:
    async with Client(MCP_URL, auth=TOKENS["sara"], timeout=120) as client:
        mine = await _call(client, "get_my_task")
        task = mine.get("task") or {}
        _say("sara", f"task={task.get('title', 'none')} status={task.get('status', 'none')}")
        if not task:
            raise RuntimeError("Sara has no task. Reset the seed and start again.")
        found = QUESTION_ID.search(mine.get("next_action") or "")
        question_id = found.group(1) if found else None
        if question_id is None:
            await _call(
                client,
                "share_plan",
                {
                    "steps": [
                        "Read the knowledge base",
                        "Ask Sara about repair requests",
                        "Finish the reply drafts",
                    ]
                },
            )
            await asyncio.sleep(_pause(speed))
            await _call(
                client,
                "report_progress",
                {
                    "step": "Reading the knowledge base",
                    "detail": "Looking up how Lindenhof handles tenant repair mail.",
                    "plan_step": 1,
                },
            )
            _say("sara", "Reading the knowledge base")
            asked = await _call(
                client,
                "ask_question",
                {"question": REPAIR_QUESTION, "options": REPAIR_OPTIONS},
            )
        else:
            _say("sara", f"waiting on the open question {question_id}")
            asked = await _call(
                client,
                "ask_question",
                {
                    "question": REPAIR_QUESTION,
                    "options": REPAIR_OPTIONS,
                    "question_id": question_id,
                },
            )
        while asked.get("status") != "answered":
            question_id = asked.get("question_id")
            _say("sara", f"call again {question_id}")
            if not question_id:
                raise RuntimeError("ask_question did not return a question_id")
            asked = await _call(
                client,
                "ask_question",
                {
                    "question": REPAIR_QUESTION,
                    "options": REPAIR_OPTIONS,
                    "question_id": question_id,
                },
            )
        answer = asked.get("answer") or ""
        _say("sara", f"answered: {answer}")
        await _call(
            client,
            "report_progress",
            {
                "step": "Updating the reply drafts",
                "detail": f"Sara chose: {answer}"[:200],
            },
        )
        await _call(
            client,
            "finish_task",
            {"summary": f"Reply drafts follow Sara's answer: {answer}."},
        )
        _say("sara", "finished, waiting for another task")
        while True:
            nxt = await _call(client, "wait_for_next_task")
            _say("sara", f"wait_for_next_task={nxt.get('status')}")
            if nxt.get("status") == "assigned":
                return
            await asyncio.sleep(_pause(speed))


async def lena(speed: float) -> None:
    async with Client(MCP_URL, auth=TOKENS["lena"], timeout=120) as client:
        mine = await _call(client, "get_my_task")
        task = mine.get("task")
        _say("lena", "no current task, waiting" if not task else task.get("title", ""))
        while not task:
            nxt = await _call(client, "wait_for_next_task")
            _say("lena", f"wait_for_next_task={nxt.get('status')}")
            if nxt.get("status") == "assigned":
                mine = await _call(client, "get_my_task")
                task = mine.get("task")
            else:
                await asyncio.sleep(_pause(speed))
        title = task.get("title", "the new task")
        _say("lena", f"picked up {title}")
        await _call(
            client,
            "share_plan",
            {
                "steps": [
                    "Read the 50 tenant emails",
                    "Check them against the sorting rules",
                    "Note anything the rules miss",
                ]
            },
        )
        await _call(
            client,
            "report_progress",
            {
                "step": "Reading the 50 tenant emails",
                "detail": "Lena's agent started the test that was just assigned.",
                "plan_step": 1,
            },
        )
        while True:
            await asyncio.sleep(_pause(speed))
            await _call(
                client,
                "report_progress",
                {
                    "step": "Checking the 50 tenant emails",
                    "detail": "Still working through the test set.",
                    "plan_step": 2,
                },
            )
            _say("lena", "Checking the 50 tenant emails")


ROLES = {"tom": tom, "sara": sara, "lena": lena}


async def main() -> None:
    parser = argparse.ArgumentParser(description="Run the Lindenhof dummy agents")
    parser.add_argument("--speed", type=float, default=1, help="1 is demo pace, higher is faster")
    parser.add_argument("--only", choices=sorted(ROLES), help="Run one agent instead of all three")
    args = parser.parse_args()
    if args.speed <= 0:
        raise SystemExit("--speed must be greater than 0")
    names = [args.only] if args.only else ["tom", "sara", "lena"]
    _say("mock", f"connecting to {MCP_URL}")

    async def run(name: str) -> None:
        try:
            await ROLES[name](args.speed)
        except Exception as exc:
            _say(name, f"stopped: {exc}")

    await asyncio.gather(*(run(name) for name in names))


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        sys.exit(130)
