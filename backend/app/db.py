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
    Note,
    ProjectView,
    Question,
    SendNote,
    Task,
    TaskStatus,
    UpdateTask,
)

_notes: list[Note] = [fixtures.OPEN_NOTE.model_copy(deep=True)]
_answers: dict[UUID, tuple[str, UUID, datetime]] = {}
_plans: dict[UUID, list[str]] = {}
_plan_steps: dict[UUID, int | None] = {}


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
            copied = fixtures.decorate_agent(agent)
            updates: dict[str, Any] = {}
            if agent_id in _plans:
                updates["plan"] = list(_plans[agent_id])
            if agent_id in _plan_steps:
                updates["plan_step"] = _plan_steps[agent_id]
            if updates:
                copied = copied.model_copy(update=updates)
            return copied
    return None


def get_project_view(project_id: UUID) -> ProjectView:
    """Return the project screen for ``project_id``.

    Phase 1 ignores ``project_id`` and always returns the Lindenhof demo.
    Plans shared during this process are copied onto the fixture agents.
    """
    del project_id
    view = fixtures.project_view()
    agents = []
    for agent in view.agents:
        updates: dict[str, Any] = {}
        if agent.id in _plans:
            updates["plan"] = list(_plans[agent.id])
        if agent.id in _plan_steps:
            updates["plan_step"] = _plan_steps[agent.id]
        agents.append(agent.model_copy(update=updates) if updates else agent)
    return view.model_copy(update={"agents": agents})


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
    """Apply an assignment update and return the task.

    Omitted fields keep the fixture values. Status is not changed here.
    Phase 1 does not persist.
    """
    changes = body.model_dump(exclude_unset=True)
    changes["updated_at"] = _now()
    return _copy_task(task_id).model_copy(update=changes)


def answer_question(question_id: UUID, body: AnswerQuestion) -> Question:
    """Store an answer and return the question.

    Phase 1 remembers the answer in this process so a waiting agent can see it.
    """
    answered_at = _now()
    _answers[question_id] = (body.answer, body.answered_by, answered_at)
    return get_question(question_id)


_SARA_OPENCODE_TOKEN = "sara-opencode"


def agent_from_token(token: str) -> Agent | None:
    """Resolve a bearer token to an agent.

    Phase 1 accepts only Sara's OpenCode token, ``sara-opencode``.
    Any other token returns None. Phase 2 reads ``agent_tokens``.
    """
    if token != _SARA_OPENCODE_TOKEN:
        return None
    return _copy_agent(fixtures.OPENCODE_ID)


def touch_agent(agent_id: UUID) -> None:
    """Record that the agent is still connected.

    Phase 1 discards the heartbeat.
    """
    del agent_id


def get_task_for_agent(agent_id: UUID) -> MyTask:
    """Return the agent's current task and the client's request.

    Phase 1 uses the fixture ``current_task_id``. Unknown agents get no task.
    ``next_action`` and ``team_notes`` are filled by the tool, not here.
    """
    agent = _copy_agent(agent_id)
    task = None
    if agent is not None and agent.current_task_id is not None:
        task = _copy_task(agent.current_task_id)
    return MyTask(
        task=task,
        client_request=fixtures.CLIENT_REQUEST,
        next_action="Describe what you are doing in plain words the team understands.",
        team_notes=[],
    )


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


def set_plan(agent_id: UUID, steps: list[str]) -> None:
    """Replace the agent's plan and start again at the first step.

    Phase 1 keeps the plan in this process. An empty plan clears the step.
    """
    _plans[agent_id] = [step.strip() for step in steps if step.strip()]
    _plan_steps[agent_id] = 0 if _plans[agent_id] else None


def add_note(agent_id: UUID, body: SendNote) -> Note:
    """Leave a note for an agent and return it.

    The note stays undelivered until ``take_notes_for_agent`` reads it.
    Phase 1 keeps it in this process.
    """
    agent = _copy_agent(agent_id)
    note = Note(
        id=uuid4(),
        agent_id=agent_id,
        task_id=agent.current_task_id if agent is not None else None,
        author_id=body.author_id,
        text=body.text,
        created_at=_now(),
        delivered_at=None,
    )
    _notes.append(note)
    return note.model_copy(deep=True)


def take_notes_for_agent(agent_id: UUID) -> list[Note]:
    """Return this agent's undelivered notes and mark them delivered.

    A second call returns only notes that arrived after this one.
    """
    delivered_at = _now()
    found: list[Note] = []
    for index, note in enumerate(_notes):
        if note.agent_id == agent_id and note.delivered_at is None:
            updated = note.model_copy(update={"delivered_at": delivered_at})
            _notes[index] = updated
            found.append(updated.model_copy(deep=True))
    return found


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
    An answer stored by ``answer_question`` in this process is included.
    """
    question = fixtures.OPEN_QUESTION.model_copy(update={"id": question_id})
    stored = _answers.get(question_id)
    if stored is None:
        return question
    answer, answered_by, answered_at = stored
    return question.model_copy(
        update={
            "answer": answer,
            "answered_by": answered_by,
            "answered_at": answered_at,
        }
    )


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

    Phase 1 does not store the event. A progress update that includes
    ``plan_step`` is remembered on the agent for this process.
    """
    del project_id, task_id, actor_person_id
    if (
        type == EventType.agent_update
        and actor_agent_id is not None
        and payload is not None
        and payload.get("plan_step") is not None
    ):
        _plan_steps[actor_agent_id] = int(payload["plan_step"])
