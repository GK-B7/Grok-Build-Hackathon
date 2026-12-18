"""One program-manager agent. Tools write through db.py, which the MCP tools read."""

import asyncio
import os
from uuid import UUID

os.environ.setdefault("PYDANTIC_AI_NO_BANNER", "1")
os.environ.setdefault("PYDANTIC_AI_NO_VERSION_CHECK", "1")

from fastapi import HTTPException
from pydantic import BaseModel, ValidationError
from pydantic_ai import Agent
from pydantic_ai.messages import ModelMessage
from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_ai.usage import UsageLimits

from app import db
from app.schemas import AnswerQuestion, CreateTask, SendNote, TaskStatus, UpdateTask

PROJECT_ID = UUID("00000000-0000-0000-0000-000000000001")
_HISTORY_LIMIT = 24
_history: list[ModelMessage] = []
_lock = asyncio.Lock()

db._load_env()
_api_key = os.environ.get("XAI_API_KEY", "")

manager = Agent(
    OpenAIChatModel(
        os.environ.get("XAI_MODEL", "grok-4.7"),
        provider=OpenAIProvider(base_url="https://api.x.ai/v1", api_key=_api_key or "missing"),
    ),
    instructions=(
        "You are the program manager for one client project. "
        "Answer only from tool results. Never invent ids, statuses, or answers. "
        "Call get_board before you answer or change anything. "
        "Call get_health when the user asks who is online, stuck, or disconnected. "
        "Read the board brief: names, statuses, and ids are already labelled. Do not ask for a second dump. "
        "Background agents learn about your changes through their MCP tools, not from this chat. "
        "answer_question is what their ask_question call is waiting on. "
        "answered_by must be a person id from the board. If the question lists options, use one of those strings. "
        "update_task assigns a person and their agent. An up_next task assigned to an agent is what wait_for_next_task returns. "
        "create_task adds work. Pass assignee_id and agent_id together when someone should own it. "
        "send_note comes back to that agent as team_notes on their next MCP call. "
        "Do not claim an agent finished the work. If two actions fit, ask the user. "
        "Reply in short markdown. Start with one sentence. "
        "When you mention more than one person, task, or agent, use a bullet list. "
        "Bold each person or agent name. Do not include ids or JSON in the reply."
    ),
)


class ChatIn(BaseModel):
    message: str


class ChatOut(BaseModel):
    reply: str


def _uuid(value: str | None) -> UUID | None:
    if value is None or not value.strip():
        return None
    return UUID(value.strip())


def _fail(exc: Exception) -> str:
    if isinstance(exc, HTTPException):
        return str(exc.detail)
    return str(exc)


def _run(fn):
    try:
        return fn().model_dump_json()
    except (HTTPException, ValidationError, ValueError) as exc:
        return _fail(exc)


def _board_brief() -> str:
    """Compact board the manager can scan without reading raw JSON."""
    view = db.get_project_view(PROJECT_ID)
    people = {person.id: person.name for person in view.people}
    agents = {agent.id: agent for agent in view.agents}
    tasks = {task.id: task for task in view.tasks}
    lines = [
        f"{view.project.name} for {view.project.client}",
        f"Client request: {view.project.client_request}",
        "People (answered_by / assignee_id / author_id):",
    ]
    for person in view.people:
        lines.append(f"- {person.name}: {person.id}")
    lines.append("Agents (agent_id):")
    for agent in view.agents:
        owner = people.get(agent.owner_id, "unassigned") if agent.owner_id else "unassigned"
        task = tasks[agent.current_task_id].title if agent.current_task_id in tasks else "none"
        state = "online" if agent.online else "offline"
        lines.append(
            f"- {agent.name} ({agent.kind}) id={agent.id} owner={owner} {state} "
            f"task={task} now={agent.now_doing or 'idle'}"
        )
    lines.append("Tasks (task_id):")
    for task in view.tasks:
        person = people.get(task.assignee_id, "unassigned") if task.assignee_id else "unassigned"
        agent = agents.get(task.agent_id) if task.agent_id else None
        agent_label = f"{agent.name} id={agent.id}" if agent else "no agent"
        lines.append(
            f"- {task.title} id={task.id} status={task.status} person={person} agent={agent_label}"
        )
        if task.summary:
            lines.append(f"  summary: {task.summary}")
    lines.append("Open questions (question_id):")
    if not view.open_questions:
        lines.append("- none")
    for question in view.open_questions:
        task = tasks.get(question.task_id)
        lines.append(
            f"- {question.text} id={question.id} task={task.title if task else question.task_id} "
            f"options={question.options}"
        )
    return "\n".join(lines)


def _health_brief() -> str:
    report = db.agent_health_report()
    lines = ["Agent health:"]
    for agent in report.agents:
        flags = []
        if agent.online:
            flags.append("online")
        if agent.stale:
            flags.append("stale")
        if agent.disconnected_while_working:
            flags.append("disconnected while working")
        lines.append(
            f"- {agent.name} ({agent.kind}) {', '.join(flags) or 'offline'} "
            f"task_status={agent.task_status or 'none'} now={agent.now_doing or 'idle'}"
        )
    if report.stuck_tasks:
        lines.append("Stuck tasks:")
        for task in report.stuck_tasks:
            lines.append(f"- {task.title} status={task.status}")
    return "\n".join(lines)


@manager.tool_plain
def get_board() -> str:
    """Current project, people, agents, tasks, and open questions, as a short labelled brief."""
    try:
        return _board_brief()
    except (HTTPException, ValidationError, ValueError) as exc:
        return _fail(exc)


@manager.tool_plain
def get_health() -> str:
    """Agents that are online, stale, or disconnected while a task is still open."""
    try:
        return _health_brief()
    except (HTTPException, ValidationError, ValueError) as exc:
        return _fail(exc)


@manager.tool_plain
def answer_question(question_id: str, answer: str, answered_by: str) -> str:
    """Store the team's answer. The background agent's MCP ask_question call receives it."""
    return _run(
        lambda: db.answer_question(
            UUID(question_id),
            AnswerQuestion(answer=answer.strip(), answered_by=UUID(answered_by)),
        )
    )


@manager.tool_plain
def update_task(
    task_id: str,
    assignee_id: str | None = None,
    agent_id: str | None = None,
    status: str | None = None,
) -> str:
    """Assign a person and agent, or set status to up_next, in_progress, needs_input, or done."""
    fields: dict[str, object] = {}
    if assignee_id is not None:
        fields["assignee_id"] = _uuid(assignee_id)
    if agent_id is not None:
        fields["agent_id"] = _uuid(agent_id)
    if status is not None and status.strip():
        fields["status"] = TaskStatus(status.strip())
    return _run(lambda: db.update_task(UUID(task_id), UpdateTask.model_validate(fields)))


@manager.tool_plain
def create_task(
    title: str,
    assignee_id: str | None = None,
    agent_id: str | None = None,
) -> str:
    """Add a task. Pass both ids when a person and their agent should own it."""
    return _run(
        lambda: db.create_task(
            PROJECT_ID,
            CreateTask(
                title=title,
                assignee_id=_uuid(assignee_id),
                agent_id=_uuid(agent_id),
            ),
        )
    )


@manager.tool_plain
def send_note(agent_id: str, author_id: str, text: str) -> str:
    """Leave a note. The agent's next MCP result includes it as team_notes."""
    return _run(
        lambda: db.add_note(
            UUID(agent_id),
            SendNote(text=text.strip(), author_id=UUID(author_id)),
        )
    )


async def chat(message: str) -> str:
    """Run one user message through the manager and keep a short history."""
    text = message.strip()
    if not text:
        raise ValueError("message is empty")
    if not os.environ.get("XAI_API_KEY", ""):
        raise RuntimeError("Set XAI_API_KEY in .env")
    async with _lock:
        result = await manager.run(
            text,
            message_history=_history,
            usage_limits=UsageLimits(request_limit=8),
        )
        _history[:] = result.all_messages()[-_HISTORY_LIMIT:]
        return result.output
