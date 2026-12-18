"""Data access. REST routes and MCP tools both call these functions.

Signatures are the contract with the MCP lane. Do not rename or reorder them.
Every write also appends an events row.
"""

import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from uuid import UUID, uuid4

from fastapi import HTTPException

from app.schemas import (
    Agent,
    AgentHealth,
    AgentHealthReport,
    AnswerQuestion,
    CreateTask,
    Event,
    EventType,
    MyTask,
    Note,
    SendNote,
    Person,
    Project,
    ProjectView,
    Question,
    Task,
    TaskStatus,
    UpdateTask,
)

ONLINE_AFTER = timedelta(seconds=60)
_client = None


def _load_env() -> None:
    path = Path(__file__).resolve().parents[2] / ".env"
    if not path.is_file():
        return
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def _sb():
    global _client
    if _client is not None:
        return _client
    _load_env()
    url = os.environ.get("SUPABASE_URL", "")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_SECRET_KEY", "")
    if not url or not key:
        raise RuntimeError(
            "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env "
            "(SUPABASE_SECRET_KEY is also accepted)."
        )
    from supabase import create_client

    _client = create_client(url, key)
    return _client


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _now_iso() -> str:
    return _now().isoformat()


def _s(value: UUID | None) -> str | None:
    return None if value is None else str(value)


def _parse_dt(value: Any) -> datetime | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        parsed = value
    else:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed


def _is_online(value: Any) -> bool:
    seen = _parse_dt(value)
    if seen is None:
        return False
    return _now() - seen <= ONLINE_AFTER


def _is_stale(value: Any, timeout_seconds: int) -> bool:
    seen = _parse_dt(value)
    if seen is None:
        return True
    return _now() - seen > timedelta(seconds=timeout_seconds)


def _rows(response) -> list[dict]:
    return list(response.data or [])


def _by_id(table: str, row_id: UUID) -> dict | None:
    response = _sb().table(table).select("*").eq("id", str(row_id)).limit(1).execute()
    rows = _rows(response)
    return rows[0] if rows else None


def _require(table: str, row_id: UUID, label: str) -> dict:
    row = _by_id(table, row_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"{label} not found")
    return row


def _insert(table: str, row: dict) -> dict:
    response = _sb().table(table).insert(row).execute()
    rows = _rows(response)
    if not rows:
        raise HTTPException(status_code=500, detail=f"Insert into {table} returned no row")
    return rows[0]


def _update(table: str, row_id: UUID, patch: dict) -> dict:
    response = _sb().table(table).update(patch).eq("id", str(row_id)).execute()
    rows = _rows(response)
    if not rows:
        raise HTTPException(status_code=404, detail=f"{table} row not found")
    return rows[0]


def _claim_task(task_id: UUID, agent_id: UUID | None) -> None:
    """Point this agent at the task, and clear any other agent that had it."""
    _sb().table("agents").update({"current_task_id": None}).eq("current_task_id", str(task_id)).execute()
    if agent_id is not None:
        _sb().table("agents").update({"current_task_id": str(task_id)}).eq("id", str(agent_id)).execute()


def _parsed(value: Any) -> Any:
    if isinstance(value, str):
        return json.loads(value)
    return value


def _task(row: dict) -> Task:
    return Task.model_validate(row)


def _question(row: dict) -> Question:
    data = dict(row)
    data["options"] = _parsed(data.get("options"))
    return Question.model_validate(data)


def _event(row: dict) -> Event:
    data = dict(row)
    data["payload"] = _parsed(data.get("payload")) or {}
    return Event.model_validate(data)


def _agent(
    row: dict,
    recent_updates: list[Event] | None = None,
    recent_notes: list[Note] | None = None,
) -> Agent:
    data = dict(row)
    data["online"] = _is_online(data.get("last_seen"))
    data["plan"] = list(data.get("plan") or [])
    data["plan_step"] = data.get("plan_step")
    data["recent_updates"] = recent_updates or []
    data["recent_notes"] = recent_notes or []
    return Agent.model_validate(data)


def _note(row: dict) -> Note:
    return Note.model_validate(row)


def get_project_view(project_id: UUID) -> ProjectView:
    """Return the project screen for ``project_id``."""
    project_row = _by_id("projects", project_id)
    if project_row is None:
        raise HTTPException(status_code=404, detail="Project not found")
    project_key = str(project_id)
    people = _rows(
        _sb().table("people").select("*").eq("project_id", project_key).order("id").execute()
    )
    agents = _rows(
        _sb().table("agents").select("*").eq("project_id", project_key).order("id").execute()
    )
    tasks = _rows(
        _sb().table("tasks").select("*").eq("project_id", project_key).order("id").execute()
    )
    task_ids = [row["id"] for row in tasks]
    if task_ids:
        questions = _rows(
            _sb()
            .table("questions")
            .select("*")
            .in_("task_id", task_ids)
            .is_("answer", "null")
            .order("created_at")
            .execute()
        )
    else:
        questions = []
    events = _rows(
        _sb()
        .table("events")
        .select("*")
        .eq("project_id", project_key)
        .order("created_at", desc=True)
        .limit(20)
        .execute()
    )
    update_rows = _rows(
        _sb()
        .table("events")
        .select("*")
        .eq("project_id", project_key)
        .eq("type", EventType.agent_update.value)
        .order("created_at", desc=True)
        .execute()
    )
    note_rows = _rows(
        _sb()
        .table("agent_notes")
        .select("*")
        .eq("project_id", project_key)
        .order("created_at", desc=True)
        .execute()
    )
    updates_by: dict[str, list[Event]] = {}
    for row in update_rows:
        agent_key = row.get("actor_agent_id")
        if not agent_key:
            continue
        bucket = updates_by.setdefault(agent_key, [])
        if len(bucket) < 5:
            bucket.append(_event(row))
    notes_by: dict[str, list[Note]] = {}
    for row in note_rows:
        bucket = notes_by.setdefault(row["agent_id"], [])
        if len(bucket) < 5:
            bucket.append(_note(row))
    return ProjectView(
        project=Project.model_validate(project_row),
        people=[Person.model_validate(row) for row in people],
        agents=[
            _agent(row, updates_by.get(row["id"], []), notes_by.get(row["id"], []))
            for row in agents
        ],
        tasks=[_task(row) for row in tasks],
        open_questions=[_question(row) for row in questions],
        recent_events=[_event(row) for row in events],
    )


def create_task(project_id: UUID, body: CreateTask) -> Task:
    """Create a task on ``project_id`` and return it."""
    _require("projects", project_id, "Project")
    task_id = uuid4()
    row = _insert(
        "tasks",
        {
            "id": str(task_id),
            "project_id": str(project_id),
            "title": body.title.strip(),
            "assignee_id": _s(body.assignee_id),
            "agent_id": _s(body.agent_id),
            "status": TaskStatus.up_next.value,
            "summary": None,
            "updated_at": _now_iso(),
        },
    )
    if body.agent_id is not None:
        _claim_task(task_id, body.agent_id)
    add_event(
        project_id,
        EventType.task_created,
        task_id=task_id,
        actor_person_id=body.assignee_id,
        payload={"title": row["title"]},
    )
    if body.assignee_id is not None or body.agent_id is not None:
        add_event(
            project_id,
            EventType.task_assigned,
            task_id=task_id,
            actor_person_id=body.assignee_id,
            actor_agent_id=body.agent_id,
            payload={"assignee_id": _s(body.assignee_id), "agent_id": _s(body.agent_id)},
        )
    return _task(row)


def update_task(task_id: UUID, body: UpdateTask) -> Task:
    """Apply a partial update and return the task."""
    existing = _require("tasks", task_id, "Task")
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        return _task(existing)
    patch: dict[str, Any] = {"updated_at": _now_iso()}
    if "assignee_id" in changes:
        patch["assignee_id"] = _s(changes["assignee_id"])
    if "agent_id" in changes:
        patch["agent_id"] = _s(changes["agent_id"])
    if "status" in changes and changes["status"] is not None:
        patch["status"] = changes["status"].value
    row = _update("tasks", task_id, patch)
    project_id = UUID(row["project_id"])
    if "agent_id" in changes:
        _claim_task(task_id, changes["agent_id"])
    if "assignee_id" in changes or "agent_id" in changes:
        add_event(
            project_id,
            EventType.task_assigned,
            task_id=task_id,
            payload={
                "assignee_id": row["assignee_id"],
                "agent_id": row["agent_id"],
            },
        )
    if "status" in changes and changes["status"] is not None:
        add_event(
            project_id,
            EventType.status_changed,
            task_id=task_id,
            actor_agent_id=UUID(row["agent_id"]) if row["agent_id"] else None,
            payload={"status": row["status"]},
        )
    return _task(row)


def answer_question(question_id: UUID, body: AnswerQuestion) -> Question:
    """Store an answer, move the task back to in progress, and return the question."""
    existing = _require("questions", question_id, "Question")
    answered_at = _now_iso()
    row = _update(
        "questions",
        question_id,
        {
            "answer": body.answer,
            "answered_by": str(body.answered_by),
            "answered_at": answered_at,
        },
    )
    task_id = UUID(existing["task_id"])
    _update(
        "tasks",
        task_id,
        {"status": TaskStatus.in_progress.value, "updated_at": answered_at},
    )
    add_event(
        UUID(existing["project_id"]),
        EventType.answer,
        task_id=task_id,
        actor_person_id=body.answered_by,
        payload={"question_id": str(question_id), "answer": body.answer},
    )
    return _question(row)


def agent_from_token(token: str) -> Agent | None:
    """Resolve a bearer token to an agent. An unknown token returns None."""
    if not token:
        return None
    response = (
        _sb().table("agent_tokens").select("agent_id").eq("token", token).limit(1).execute()
    )
    rows = _rows(response)
    if not rows:
        return None
    agent = _by_id("agents", UUID(rows[0]["agent_id"]))
    if agent is None:
        return None
    return _agent(agent)


def touch_agent(agent_id: UUID) -> None:
    """Record that the agent is still connected."""
    _sb().table("agents").update({"last_seen": _now_iso()}).eq("id", str(agent_id)).execute()


def get_task_for_agent(agent_id: UUID) -> MyTask:
    """Return the agent's current task and the client's request.

    An up-next task moves to in progress. A task that needs input includes
    the open question id.
    """
    agent = _by_id("agents", agent_id)
    if agent is None:
        return MyTask(task=None, client_request="")
    project = _by_id("projects", UUID(agent["project_id"]))
    client_request = "" if project is None else project["client_request"]
    task = None
    question_id = None
    if agent["current_task_id"]:
        task_id = UUID(agent["current_task_id"])
        task_row = _by_id("tasks", task_id)
        if task_row is not None:
            if task_row["status"] == TaskStatus.up_next.value:
                task_row = _update(
                    "tasks",
                    task_id,
                    {
                        "status": TaskStatus.in_progress.value,
                        "agent_id": str(agent_id),
                        "updated_at": _now_iso(),
                    },
                )
                _claim_task(task_id, agent_id)
                add_event(
                    UUID(task_row["project_id"]),
                    EventType.status_changed,
                    task_id=task_id,
                    actor_agent_id=agent_id,
                    payload={"from": TaskStatus.up_next.value, "to": TaskStatus.in_progress.value},
                )
            task = _task(task_row)
            if task.status == TaskStatus.needs_input:
                open_question = open_question_for_task(task.id)
                if open_question is not None:
                    question_id = open_question.id
    return MyTask(task=task, client_request=client_request, question_id=question_id)


def set_task_status(task_id: UUID, status: TaskStatus, agent_id: UUID) -> Task:
    """Set a task's status on behalf of an agent and return the task."""
    _require("tasks", task_id, "Task")
    row = _update(
        "tasks",
        task_id,
        {
            "status": status.value,
            "agent_id": str(agent_id),
            "updated_at": _now_iso(),
        },
    )
    if status == TaskStatus.in_progress:
        _claim_task(task_id, agent_id)
    add_event(
        UUID(row["project_id"]),
        EventType.status_changed,
        task_id=task_id,
        actor_agent_id=agent_id,
        payload={"status": status.value},
    )
    return _task(row)


def set_now_doing(
    agent_id: UUID,
    step: str,
    detail: str,
    plan_step: int | None = None,
) -> None:
    """Save the current step and record it on the timeline."""
    agent = _require("agents", agent_id, "Agent")
    _sb().table("agents").update({"now_doing": step, "plan_step": plan_step}).eq(
        "id", str(agent_id)
    ).execute()
    task_id = UUID(agent["current_task_id"]) if agent["current_task_id"] else None
    add_event(
        UUID(agent["project_id"]),
        EventType.agent_update,
        task_id=task_id,
        actor_agent_id=agent_id,
        payload={"step": step, "detail": detail, "plan_step": plan_step},
    )


def set_plan(agent_id: UUID, steps: list[str]) -> None:
    """Replace the agent's plan and record it on the timeline."""
    agent = _require("agents", agent_id, "Agent")
    saved = list(steps)
    _sb().table("agents").update({"plan": saved, "plan_step": None}).eq(
        "id", str(agent_id)
    ).execute()
    task_id = UUID(agent["current_task_id"]) if agent["current_task_id"] else None
    add_event(
        UUID(agent["project_id"]),
        EventType.agent_update,
        task_id=task_id,
        actor_agent_id=agent_id,
        payload={"plan": saved},
    )


def add_note(agent_id: UUID, body: SendNote) -> Note:
    """Queue a note for the agent. It stays until the agent takes it."""
    agent = _require("agents", agent_id, "Agent")
    row = _insert(
        "agent_notes",
        {
            "id": str(uuid4()),
            "project_id": agent["project_id"],
            "agent_id": str(agent_id),
            "task_id": agent["current_task_id"],
            "author_id": str(body.author_id),
            "text": body.text,
            "created_at": _now_iso(),
            "delivered_at": None,
        },
    )
    return _note(row)


def take_notes_for_agent(agent_id: UUID) -> list[Note]:
    """Return undelivered notes for this agent and mark them delivered."""
    response = (
        _sb()
        .table("agent_notes")
        .select("*")
        .eq("agent_id", str(agent_id))
        .is_("delivered_at", "null")
        .order("created_at")
        .execute()
    )
    delivered_at = _now_iso()
    notes: list[Note] = []
    for row in _rows(response):
        updated = _update("agent_notes", UUID(row["id"]), {"delivered_at": delivered_at})
        notes.append(_note(updated))
    return notes


def open_question_for_task(task_id: UUID) -> Question | None:
    """Return the unanswered question on this task, if there is one."""
    response = (
        _sb()
        .table("questions")
        .select("*")
        .eq("task_id", str(task_id))
        .is_("answer", "null")
        .order("created_at")
        .limit(1)
        .execute()
    )
    rows = _rows(response)
    if not rows:
        return None
    return _question(rows[0])


def create_question(
    task_id: UUID,
    agent_id: UUID,
    text: str,
    options: list[str],
) -> Question:
    """Ask a person a question, move the task to needs input, and return it.

    An unanswered question on this task is returned as-is.
    """
    task = _require("tasks", task_id, "Task")
    existing = open_question_for_task(task_id)
    if existing is not None:
        return existing
    question_id = uuid4()
    created_at = _now_iso()
    row = _insert(
        "questions",
        {
            "id": str(question_id),
            "project_id": task["project_id"],
            "task_id": str(task_id),
            "agent_id": str(agent_id),
            "text": text,
            "options": list(options),
            "answer": None,
            "answered_by": None,
            "answered_at": None,
            "created_at": created_at,
        },
    )
    _update(
        "tasks",
        task_id,
        {"status": TaskStatus.needs_input.value, "updated_at": created_at},
    )
    add_event(
        UUID(task["project_id"]),
        EventType.question,
        task_id=task_id,
        actor_agent_id=agent_id,
        payload={"question_id": str(question_id), "text": text},
    )
    return _question(row)


def get_question(question_id: UUID) -> Question:
    """Return one question."""
    return _question(_require("questions", question_id, "Question"))


def next_task_for_agent(agent_id: UUID) -> Task | None:
    """Return the next up-next task assigned to this agent, or None."""
    response = (
        _sb()
        .table("tasks")
        .select("*")
        .eq("agent_id", str(agent_id))
        .eq("status", TaskStatus.up_next.value)
        .order("updated_at")
        .limit(1)
        .execute()
    )
    rows = _rows(response)
    if not rows:
        return None
    task = _task(rows[0])
    return set_task_status(task.id, TaskStatus.in_progress, agent_id)


def finish_task(task_id: UUID, summary: str, agent_id: UUID) -> Task:
    """Mark a task done, store the summary, and return the task."""
    _require("tasks", task_id, "Task")
    row = _update(
        "tasks",
        task_id,
        {
            "status": TaskStatus.done.value,
            "summary": summary,
            "agent_id": str(agent_id),
            "updated_at": _now_iso(),
        },
    )
    _sb().table("agents").update({"current_task_id": None}).eq("id", str(agent_id)).eq(
        "current_task_id", str(task_id)
    ).execute()
    add_event(
        UUID(row["project_id"]),
        EventType.status_changed,
        task_id=task_id,
        actor_agent_id=agent_id,
        payload={"status": TaskStatus.done.value, "summary": summary},
    )
    return _task(row)


def add_event(
    project_id: UUID,
    type: EventType,
    task_id: UUID | None = None,
    actor_person_id: UUID | None = None,
    actor_agent_id: UUID | None = None,
    payload: dict[str, Any] | None = None,
) -> None:
    """Append one activity-log event."""
    _insert(
        "events",
        {
            "project_id": str(project_id),
            "type": type.value,
            "task_id": _s(task_id),
            "actor_person_id": _s(actor_person_id),
            "actor_agent_id": _s(actor_agent_id),
            "payload": payload or {},
            "created_at": _now_iso(),
        },
    )


_WORKING = {TaskStatus.in_progress, TaskStatus.needs_input}


def _agent_rows() -> list[dict]:
    return _rows(_sb().table("agents").select("*").order("id").execute())


def _tasks_for(ids: list[str]) -> dict[str, dict]:
    if not ids:
        return {}
    rows = _rows(_sb().table("tasks").select("*").in_("id", ids).execute())
    return {row["id"]: row for row in rows}


def _health(row: dict, timeout_seconds: int, tasks: dict[str, dict]) -> AgentHealth:
    agent = _agent(row)
    task_row = tasks.get(str(row["current_task_id"])) if row.get("current_task_id") else None
    status = TaskStatus(task_row["status"]) if task_row else None
    stale = _is_stale(row.get("last_seen"), timeout_seconds)
    return AgentHealth(
        agent_id=agent.id,
        name=agent.name,
        kind=agent.kind,
        last_seen=agent.last_seen,
        online=agent.online,
        stale=stale,
        current_task_id=agent.current_task_id,
        task_status=status,
        now_doing=agent.now_doing,
        disconnected_while_working=stale and status in _WORKING,
    )


def get_agent_health(agent_id: UUID, timeout_seconds: int = 60) -> AgentHealth | None:
    """Return heartbeat and stuck-work flags for one agent, or None if missing."""
    row = _by_id("agents", agent_id)
    if row is None:
        return None
    task_id = row.get("current_task_id")
    tasks = _tasks_for([task_id] if task_id else [])
    return _health(row, timeout_seconds, tasks)


def get_stale_agents(timeout_seconds: int = 60) -> list[Agent]:
    """Return agents with no heartbeat inside the timeout."""
    return [
        _agent(row)
        for row in _agent_rows()
        if _is_stale(row.get("last_seen"), timeout_seconds)
    ]


def get_stuck_tasks(timeout_minutes: int = 10) -> list[Task]:
    """Return in-progress and needs-input tasks that have not changed in time."""
    cutoff = _now() - timedelta(minutes=timeout_minutes)
    rows = _rows(
        _sb()
        .table("tasks")
        .select("*")
        .in_("status", [TaskStatus.in_progress.value, TaskStatus.needs_input.value])
        .execute()
    )
    stuck = []
    for row in rows:
        updated = _parse_dt(row.get("updated_at"))
        if updated is None or updated < cutoff:
            stuck.append(_task(row))
    return stuck


def agent_health_report(timeout_seconds: int = 60, timeout_minutes: int = 10) -> AgentHealthReport:
    """Summarize stale agents, agents who dropped mid-task, and stuck tasks."""
    rows = _agent_rows()
    tasks = _tasks_for([row["current_task_id"] for row in rows if row.get("current_task_id")])
    agents = [_health(row, timeout_seconds, tasks) for row in rows]
    return AgentHealthReport(
        agents=agents,
        stale_agents=[item for item in agents if item.stale],
        disconnected_while_working=[item for item in agents if item.disconnected_while_working],
        stuck_tasks=get_stuck_tasks(timeout_minutes),
    )
