"""FastMCP tools for coding agents.

Every tool acts as Sara's OpenCode agent. Token lookup arrives in Phase 2.
Tools call db.py only. Describe work in plain words the team understands.
This folder is named `mcp`, which is also the SDK's import name, so app.main
loads this file by path instead of `import mcp`.
"""

import time
from uuid import UUID

from fastmcp import FastMCP

from app import db, fixtures
from app.schemas import (
    Agent,
    AskResult,
    EventType,
    MyTask,
    NextTaskResult,
    Ok,
    ProgressResult,
    TaskStatus,
)

mcp = FastMCP("Beyond the Terminal")

_PHASE1_TOKEN = "phase-1"
_WAIT_SECONDS = 25


def _sara() -> Agent:
    agent = db.agent_from_token(_PHASE1_TOKEN)
    if agent is None:
        raise RuntimeError("Phase 1 token did not resolve to an agent")
    db.touch_agent(agent.id)
    return agent


def _require_task_id(agent: Agent) -> UUID:
    mine = db.get_task_for_agent(agent.id)
    if mine.task is None:
        raise RuntimeError("No current task. Call wait_for_next_task first.")
    return mine.task.id


@mcp.tool
def get_my_task() -> MyTask:
    """Call this when you start, or when you need your current task again.

    Describe what you are doing in plain words the team understands.
    Read client_request and team_notes before you change the project.
    The server marks the task in_progress. Follow next_action.
    If task is null, call wait_for_next_task.
    """
    agent = _sara()
    mine = db.get_task_for_agent(agent.id)
    if mine.task is None:
        return MyTask(
            task=None,
            client_request=mine.client_request,
            next_action="Call wait_for_next_task.",
            team_notes=db.take_notes_for_agent(agent.id),
        )
    task = db.set_task_status(mine.task.id, TaskStatus.in_progress, agent.id)
    return MyTask(
        task=task,
        client_request=mine.client_request,
        next_action="Do this task, and describe what you are doing in plain words the team understands.",
        team_notes=db.take_notes_for_agent(agent.id),
    )


@mcp.tool
def share_plan(steps: list[str]) -> Ok:
    """Call this when you know the steps, before you start the work.

    Write each step in plain words the team understands. The server stores
    the plan. Follow next_action, then describe the step you are on with
    report_progress.
    """
    agent = _sara()
    db.set_plan(agent.id, steps)
    return Ok(
        ok=True,
        next_action="Follow the plan from the first step, and describe that step in plain words.",
    )


@mcp.tool
def report_progress(
    step: str,
    detail: str,
    plan_step: int | None = None,
) -> ProgressResult:
    """Call this when you start or finish a visible step.

    step is the short line the team sees. detail is one or two plain sentences
    about what changed. Use words the team understands, not tool or file names.
    Read team_notes, then follow next_action.
    """
    agent = _sara()
    task_id = None
    mine = db.get_task_for_agent(agent.id)
    if mine.task is not None:
        task_id = mine.task.id
    db.set_now_doing(agent.id, step)
    db.add_event(
        fixtures.PROJECT_ID,
        EventType.agent_update,
        task_id=task_id,
        actor_agent_id=agent.id,
        payload={"step": step, "detail": detail, "plan_step": plan_step},
    )
    return ProgressResult(
        next_action="Keep going. If you need the team to decide something, call ask_question.",
        team_notes=db.take_notes_for_agent(agent.id),
    )


@mcp.tool
def ask_question(
    question: str,
    options: list[str],
    question_id: UUID | None = None,
) -> AskResult:
    """Call this when you need a person to choose before you can continue.

    Write the question and the options in plain words the team understands.
    The first call omits question_id. This tool checks for an answer once a
    second for up to 25 seconds. If status is call_again, call this tool again
    with the same question_id. If status is answered, use answer and continue.
    The server marks the task needs_input while it waits, then in_progress
    when an answer arrives. Do not guess.
    """
    agent = _sara()
    if question_id is None:
        task_id = _require_task_id(agent)
        created = db.create_question(task_id, agent.id, question, options)
        question_id = created.id
    else:
        task_id = db.get_question(question_id).task_id
    db.set_task_status(task_id, TaskStatus.needs_input, agent.id)

    deadline = time.monotonic() + _WAIT_SECONDS
    while True:
        found = db.get_question(question_id)
        if found.answer:
            db.set_task_status(task_id, TaskStatus.in_progress, agent.id)
            return AskResult(
                status="answered",
                question_id=found.id,
                answer=found.answer,
                next_action="Use the answer and continue. Describe what you do next in plain words the team understands.",
                team_notes=db.take_notes_for_agent(agent.id),
            )
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return AskResult(
                status="call_again",
                question_id=question_id,
                answer=None,
                next_action="Call ask_question again with this same question_id.",
                team_notes=db.take_notes_for_agent(agent.id),
            )
        time.sleep(min(1.0, remaining))


@mcp.tool
def finish_task(summary: str) -> Ok:
    """Call this when the current task is complete.

    summary is a few plain sentences about what the team now has. Use words
    they understand. The server marks the task done. Follow next_action.
    """
    agent = _sara()
    task_id = _require_task_id(agent)
    db.finish_task(task_id, summary, agent.id)
    return Ok(ok=True, next_action="Call wait_for_next_task.")


@mcp.tool
def wait_for_next_task() -> NextTaskResult:
    """Call this when you have no current task.

    If status is call_again, call this tool again. If status is assigned,
    call get_my_task and describe the work in plain words the team understands.
    Follow next_action.
    """
    agent = _sara()
    task = db.next_task_for_agent(agent.id)
    if task is None:
        return NextTaskResult(
            status="call_again",
            task=None,
            next_action="Call wait_for_next_task again.",
        )
    return NextTaskResult(
        status="assigned",
        task=task,
        next_action="Call get_my_task and start the assigned task. Describe the work in plain words the team understands.",
    )
