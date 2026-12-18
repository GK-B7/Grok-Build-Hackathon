"""FastMCP tools for coding agents.

Every tool acts as Sara's OpenCode agent. Token lookup arrives in Phase 2.
Tools call db.py only. This folder is named `mcp`, which is also the SDK's
import name, so app.main loads this file by path instead of `import mcp`.
"""

from uuid import UUID

from fastmcp import FastMCP

from app import db
from app.schemas import Agent, AskResult, MyTask, NextTaskResult, Ok, Task, TaskStatus

mcp = FastMCP("Beyond the Terminal")

_PHASE1_TOKEN = "phase-1"


def _sara() -> Agent:
    agent = db.agent_from_token(_PHASE1_TOKEN)
    if agent is None:
        raise RuntimeError("Phase 1 token did not resolve to an agent")
    db.touch_agent(agent.id)
    return agent


@mcp.tool
def get_my_task() -> MyTask:
    """Call this when you start, or when you need your current task again.

    Read client_request before you change the project. If task is null, you
    have nothing in progress: call wait_for_next_task and work on what it assigns.
    """
    return db.get_task_for_agent(_sara().id)


@mcp.tool
def set_status(status: TaskStatus) -> Task:
    """Call this when your current task changes state.

    Pass in_progress when you start, and needs_input when you are blocked on a
    person. The result is the updated task. Keep working from that task.
    """
    agent = _sara()
    mine = db.get_task_for_agent(agent.id)
    if mine.task is None:
        raise RuntimeError("No current task. Call wait_for_next_task first.")
    return db.set_task_status(mine.task.id, status, agent.id)


@mcp.tool
def report_progress(text: str) -> Ok:
    """Call this when you start a visible step, so the team can see it.

    Pass one short sentence, such as "Writing the sorting rules". ok means the
    line was recorded. Then keep working.
    """
    db.set_now_doing(_sara().id, text)
    return Ok(ok=True)


@mcp.tool
def ask_question(
    question: str,
    options: list[str],
    question_id: UUID | None = None,
) -> AskResult:
    """Call this when you need a person to choose before you can continue.

    Pass the question and the options the first time, and omit question_id.
    If status is call_again, call this tool again with the same question_id.
    If status is answered, use answer and continue the task. Do not guess.
    """
    agent = _sara()
    if question_id is None:
        mine = db.get_task_for_agent(agent.id)
        if mine.task is None:
            raise RuntimeError("No current task to attach this question to.")
        created = db.create_question(mine.task.id, agent.id, question, options)
        return AskResult(status="call_again", question_id=created.id, answer=None)
    found = db.get_question(question_id)
    return AskResult(
        status="answered",
        question_id=found.id,
        answer="Only forward to the caretaker",
    )


@mcp.tool
def finish_task(summary: str) -> Task:
    """Call this when the current task is complete.

    Pass a short summary of what you changed. The result is the finished task,
    with status done. Then call wait_for_next_task.
    """
    agent = _sara()
    mine = db.get_task_for_agent(agent.id)
    if mine.task is None:
        raise RuntimeError("No current task to finish.")
    return db.finish_task(mine.task.id, summary, agent.id)


@mcp.tool
def wait_for_next_task() -> NextTaskResult:
    """Call this when you have no current task.

    If status is call_again, call this tool again. If status is assigned,
    start the returned task and call set_status with in_progress.
    """
    task = db.next_task_for_agent(_sara().id)
    if task is None:
        return NextTaskResult(status="call_again", task=None)
    return NextTaskResult(status="assigned", task=task)
