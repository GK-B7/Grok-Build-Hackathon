"""FastMCP tools for coding agents.

Tools call db.py only. This folder is named mcp, which is also the SDK's
import name, so app.main loads this file by path instead of importing it.
"""

import asyncio
import importlib.util
import time
from pathlib import Path
from uuid import UUID

from fastmcp import Context, FastMCP
from fastmcp.exceptions import ToolError

from app import db
from app.schemas import AskResult, MyTask, NextTaskResult, Ok, ProgressResult, TaskStatus

_auth_path = Path(__file__).with_name("auth.py")
_auth_spec = importlib.util.spec_from_file_location("agent_auth", _auth_path)
if _auth_spec is None or _auth_spec.loader is None:
    raise RuntimeError(f"Cannot load agent auth from {_auth_path}")
_auth = importlib.util.module_from_spec(_auth_spec)
_auth_spec.loader.exec_module(_auth)
current_agent = _auth.current_agent

WAIT_SECONDS = 25
CHECK_EVERY_SECONDS = 1

mcp = FastMCP(
    "Beyond the Terminal",
    instructions=(
        "You work in a team. Your teammates watch your progress live. "
        "Call get_my_task first, then share_plan. Call report_progress before "
        "and after every meaningful step, in plain words the team understands, "
        "not code talk. If you are unsure about a decision, call ask_question "
        "instead of guessing. Follow any team_notes you receive and confirm "
        "them in your next report_progress. When the task is done, call "
        "finish_task, then wait_for_next_task. Always follow next_action."
    ),
)
mcp.add_middleware(_auth.AgentAuthMiddleware())


def _plan_step_error(plan_length: int) -> str:
    if plan_length == 0:
        return "Call share_plan before report_progress with a plan_step."
    return (
        f"plan_step must be from 1 to {plan_length}, matching a step in your plan. "
        'Example: plan_step=1 for "Read the knowledge base".'
    )


async def _notes(agent_id: UUID):
    return await asyncio.to_thread(db.take_notes_for_agent, agent_id)


async def _current_task_id(agent_id: UUID) -> UUID:
    mine = await asyncio.to_thread(db.get_task_for_agent, agent_id)
    if mine.task is None:
        raise ToolError(
            "You have no current task. Call wait_for_next_task, then get_my_task."
        )
    return mine.task.id


@mcp.tool
async def get_my_task(ctx: Context) -> MyTask:
    """Call this first, before share_plan or any other tool.

    You get your current task and the client's request. Read team_notes before
    you start. Example task: "Reply drafts from the knowledge base" for
    Hausverwaltung Lindenhof.

    If the task needs input, next_action names the open question_id. Call
    ask_question with that id and wait. Otherwise call share_plan. If task is
    null, call wait_for_next_task. Do not start work without a task.
    """
    agent = await current_agent(ctx)
    mine = await asyncio.to_thread(db.get_task_for_agent, agent.id)
    notes = await _notes(agent.id)
    if mine.task is None:
        return MyTask(
            task=None,
            client_request=mine.client_request,
            next_action="You have no task yet. Call wait_for_next_task.",
            team_notes=notes,
        )
    next_action = (
        "Call share_plan with 3 to 6 short steps, then start step 1 "
        "and call report_progress."
    )
    if mine.task.status == TaskStatus.needs_input:
        view = await asyncio.to_thread(db.get_project_view, UUID(int=0))
        open_question = next(
            (
                question
                for question in view.open_questions
                if question.task_id == mine.task.id and question.answer is None
            ),
            None,
        )
        if open_question is not None:
            next_action = (
                "You have an open question. Call ask_question with "
                f"question_id={open_question.id} and wait for the answer."
            )
    return MyTask(
        task=mine.task,
        client_request=mine.client_request,
        next_action=next_action,
        team_notes=notes,
    )


@mcp.tool
async def share_plan(steps: list[str], ctx: Context) -> Ok:
    """Call this right after get_my_task, before you start working.

    steps is the ordered list of things you will do, in plain words the team
    understands. Send 3 to 6 steps when you can. Example for the reply-drafts
    task: ["Read the knowledge base", "Draft replies for repair requests",
    "Ask Sara when a rule is missing"].

    ok true means the team can see the plan. Then follow next_action.
    """
    agent = await current_agent(ctx)
    cleaned = [step.strip() for step in steps]
    if not 1 <= len(cleaned) <= 8 or any(len(step) == 0 or len(step) > 80 for step in cleaned):
        raise ToolError(
            "Send 1 to 8 steps, each at most 80 characters. "
            'Example: "Draft replies for repair requests".'
        )
    await asyncio.to_thread(db.set_plan, agent.id, cleaned)
    return Ok(
        ok=True,
        next_action="Start step 1 and call report_progress with plan_step=1.",
    )


@mcp.tool
async def report_progress(
    step: str,
    detail: str,
    ctx: Context,
    plan_step: int | None = None,
) -> ProgressResult:
    """Call this before and after every meaningful step.

    step is the short line the team sees right now, in plain words, at most
    120 characters. Example: "Writing reply templates for repair requests".
    detail is one or two sentences on what you found or why, such as
    "Repair requests need Sara's decision before a draft can promise a date."
    plan_step is which plan step this is, starting at 1. Omit it only when
    the work is not one of the planned steps.

    Read team_notes. If there are any, follow them and confirm that in your
    next report_progress. Then follow next_action.
    """
    agent = await current_agent(ctx)
    short = step.strip()
    if not short or len(short) > 120:
        raise ToolError(
            "step is the short line the team sees. It cannot be empty and "
            'must be at most 120 characters. Example: "Writing reply templates '
            'for repair requests".'
        )
    if plan_step is not None and not 1 <= plan_step <= len(agent.plan):
        raise ToolError(_plan_step_error(len(agent.plan)))
    await asyncio.to_thread(db.set_now_doing, agent.id, short)
    notes = await _notes(agent.id)
    if notes:
        next_action = (
            "Read team_notes, follow them, and confirm them in your next report_progress."
        )
    else:
        next_action = "Keep working and call report_progress after your next step."
    return ProgressResult(next_action=next_action, team_notes=notes)


@mcp.tool
async def ask_question(
    question: str,
    options: list[str],
    ctx: Context,
    question_id: UUID | None = None,
) -> AskResult:
    """Call this instead of guessing when the team must choose.

    question is one plain sentence. options are the choices, 2 to 4 of them,
    each at most 40 characters. Example question: "Repair requests: write a
    reply draft, or only forward them to the caretaker?" Example options:
    ["Write a reply draft", "Only forward to the caretaker"]. Leave
    question_id empty the first time.

    If status is answered, use answer and follow next_action. If status is
    call_again, call ask_question again with that same question_id. Do not
    ask a new question while this one is open. Read team_notes either way.
    """
    agent = await current_agent(ctx)
    if question_id is None:
        cleaned = [option.strip() for option in options]
        if not 2 <= len(cleaned) <= 4 or any(
            len(option) == 0 or len(option) > 40 for option in cleaned
        ):
            raise ToolError(
                "Send 2 to 4 options, each at most 40 characters. "
                'Example: ["Write a reply draft", "Only forward to the caretaker"].'
            )
        task_id = await _current_task_id(agent.id)
        created = await asyncio.to_thread(
            db.create_question, task_id, agent.id, question.strip(), cleaned
        )
        question_id = created.id

    deadline = time.monotonic() + WAIT_SECONDS
    while True:
        found = await asyncio.to_thread(db.get_question, question_id)
        if found.answer:
            return AskResult(
                status="answered",
                question_id=found.id,
                answer=found.answer,
                next_action="Continue the task using this answer and call report_progress.",
                team_notes=await _notes(agent.id),
            )
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return AskResult(
                status="call_again",
                question_id=question_id,
                answer=None,
                next_action=(
                    f"No answer yet. Call ask_question again with question_id={question_id}. "
                    "Do not ask a new question."
                ),
                team_notes=await _notes(agent.id),
            )
        await asyncio.sleep(min(CHECK_EVERY_SECONDS, remaining))


@mcp.tool
async def finish_task(summary: str, ctx: Context) -> Ok:
    """Call this when the current task is complete, then wait_for_next_task.

    summary is one or two plain sentences about what the team now has.
    Example: "Reply drafts now forward repair requests to the caretaker and
    do not promise a date."

    ok true means the task is finished. Follow next_action.
    """
    agent = await current_agent(ctx)
    text = summary.strip()
    if not text:
        raise ToolError(
            "summary needs one or two sentences about what you delivered. "
            'Example: "Reply drafts now forward repair requests to the caretaker."'
        )
    task_id = await _current_task_id(agent.id)
    await asyncio.to_thread(db.finish_task, task_id, text, agent.id)
    return Ok(ok=True, next_action="Call wait_for_next_task.")


@mcp.tool
async def wait_for_next_task(ctx: Context) -> NextTaskResult:
    """Call this after finish_task, or when get_my_task has no task.

    This waits up to 25 seconds for a new task. If status is assigned, the
    task is yours: follow next_action and call get_my_task. Example task:
    "Test with 50 real tenant emails". If status is call_again, call
    wait_for_next_task again. Do not invent a task.
    """
    agent = await current_agent(ctx)
    deadline = time.monotonic() + WAIT_SECONDS
    while True:
        task = await asyncio.to_thread(db.next_task_for_agent, agent.id)
        if task is not None:
            return NextTaskResult(
                status="assigned",
                task=task,
                next_action="Call get_my_task to start it.",
            )
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return NextTaskResult(
                status="call_again",
                task=None,
                next_action="No new task yet. Call wait_for_next_task again.",
            )
        await asyncio.sleep(min(CHECK_EVERY_SECONDS, remaining))
