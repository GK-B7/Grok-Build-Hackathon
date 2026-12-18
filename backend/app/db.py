"""Data access.

Phase 1 returns the Lindenhof fixtures. Phase 2 replaces the function bodies
with Supabase queries. Signatures stay as they are here.
"""

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from app import fixtures
from app.schemas import (
    Agent,
    AnswerQuestion,
    CreateTask,
    EventType,
    MyTask,
    Question,
    Task,
    TaskStatus,
    UpdateTask,
    ProjectView,
)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _copy_task(task_id: UUID) -> Task:
    for task in fixtures.TASKS:
        if task.id == task_id:
            return task.model_copy(deep=True)
    return fixtures.TASKS[0].model_copy(deep=True, update={"id": task_id})


def _copy_agent(agent_id: UUID) -> Agent | None:
    for agent in fixtures.AGENTS:
        if agent.id == agent_id:
            return agent.model_copy(deep=True)
    return None


def get_project_view(project_id: UUID) -> ProjectView:
    """Return the project screen for ``project_id``.

    Phase 1 ignores ``project_id`` and always returns the Lindenhof demo.
    """
    del project_id
    return fixtures.project_view()


def create_task(project_id: UUID, body: CreateTask) -> Task:
    """Create a task on ``project_id`` and return it.

    Phase 1 does not persist the task. The returned task is ``up_next``.
    """
    del project_id
    return Task(
        id=uuid4(),
        title=body.title.strip(),
        assignee_id=body.assignee_id,
        agent_id=body.agent_id,
        status=TaskStatus.up_next,
        summary=None,
        updated_at=_now(),
    )


def update_task(task_id: UUID, body: UpdateTask) -> Task:
    """Apply a partial update and return the task.

    Omitted fields keep the fixture values. Phase 1 does not persist.
    """
    changes = body.model_dump(exclude_unset=True)
    changes["updated_at"] = _now()
    return _copy_task(task_id).model_copy(update=changes)


def answer_question(question_id: UUID, body: AnswerQuestion) -> Question:
    """Store an answer and return the question.

    Phase 1 returns the open Lindenhof question with the answer filled in.
    """
    return fixtures.OPEN_QUESTION.model_copy(
        update={
            "id": question_id,
            "answer": body.answer,
            "answered_by": body.answered_by,
            "answered_at": _now(),
        }
    )


def agent_from_token(token: str) -> Agent | None:
    """Resolve a bearer token to an agent.

    Phase 1 maps every non-empty token to Sara's OpenCode agent.
    An empty token returns None. Phase 2 reads ``agent_tokens``.
    """
    if not token:
        return None
    sara = next(agent for agent in fixtures.AGENTS if agent.id == fixtures.OPENCODE_ID)
    return sara.model_copy(deep=True)


def touch_agent(agent_id: UUID) -> None:
    """Record that the agent is still connected.

    Phase 1 discards the heartbeat.
    """
    del agent_id


def get_task_for_agent(agent_id: UUID) -> MyTask:
    """Return the agent's current task and the client's request.

    Phase 1 uses the fixture ``current_task_id``. Unknown agents get no task.
    """
    agent = _copy_agent(agent_id)
    task = None
    if agent is not None and agent.current_task_id is not None:
        task = _copy_task(agent.current_task_id)
    return MyTask(task=task, client_request=fixtures.CLIENT_REQUEST)


def set_task_status(task_id: UUID, status: TaskStatus, agent_id: UUID) -> Task:
    """Set a task's status on behalf of an agent and return the task.

    Phase 1 returns an updated copy and does not persist it.
    """
    return _copy_task(task_id).model_copy(
        update={"status": status, "agent_id": agent_id, "updated_at": _now()}
    )


def set_now_doing(agent_id: UUID, text: str) -> None:
    """Set the short status line shown on the agent panel.

    Phase 1 discards the text.
    """
    del agent_id, text


def create_question(
    task_id: UUID,
    agent_id: UUID,
    text: str,
    options: list[str],
) -> Question:
    """Ask a person a question and return it.

    Phase 1 returns the open Lindenhof question so callers can poll its id.
    The task, agent, text, and options are copied onto that question.
    """
    return fixtures.OPEN_QUESTION.model_copy(
        update={
            "task_id": task_id,
            "agent_id": agent_id,
            "text": text,
            "options": list(options),
        }
    )


def get_question(question_id: UUID) -> Question:
    """Return one question.

    Phase 1 returns the open Lindenhof question, using ``question_id`` as its id.
    """
    return fixtures.OPEN_QUESTION.model_copy(update={"id": question_id})


def next_task_for_agent(agent_id: UUID) -> Task | None:
    """Return the next task this agent should pick up, or None if there is not one yet.

    Phase 1 returns None. Sara's agent is still blocked on the open question,
    and the remaining ``up_next`` task has no agent.
    """
    del agent_id
    return None


def finish_task(task_id: UUID, summary: str, agent_id: UUID) -> Task:
    """Mark a task done, store the summary, and return the task.

    Phase 1 returns an updated copy and does not persist it.
    """
    return _copy_task(task_id).model_copy(
        update={
            "status": TaskStatus.done,
            "summary": summary,
            "agent_id": agent_id,
            "updated_at": _now(),
        }
    )


def add_event(
    project_id: UUID,
    type: EventType,
    task_id: UUID | None = None,
    actor_person_id: UUID | None = None,
    actor_agent_id: UUID | None = None,
    payload: dict[str, Any] | None = None,
) -> None:
    """Append one activity-log event.

    Phase 1 discards the event.
    """
    del project_id, type, task_id, actor_person_id, actor_agent_id, payload
