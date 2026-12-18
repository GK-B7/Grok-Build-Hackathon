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
        "Background agents learn about your changes through their MCP tools, not from this chat. "
        "answer_question is what their ask_question call is waiting on. "
        "answered_by must be a person id from the board. If the question lists options, use one of those strings. "
        "update_task assigns a person and their agent. An up_next task assigned to an agent is what wait_for_next_task returns. "
        "create_task adds work. Pass assignee_id and agent_id together when someone should own it. "
        "send_note comes back to that agent as team_notes on their next MCP call. "
        "Do not claim an agent finished the work. If two actions fit, ask the user. "
        "Reply in short plain sentences."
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


@manager.tool_plain
def get_board() -> str:
    """Current project, people, agents, tasks, open questions, and recent events."""
    return _run(lambda: db.get_project_view(PROJECT_ID))


@manager.tool_plain
def get_health() -> str:
    """Agents that are online, stale, or disconnected while a task is still open."""
    return _run(db.agent_health_report)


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
