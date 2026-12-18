"""The shared contract.

Web types are generated from these models. Change this file only in a pull
request that also regenerates frontend/lib/api-types.ts.
"""

from datetime import datetime
from enum import StrEnum
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class TaskStatus(StrEnum):
    up_next = "up_next"
    in_progress = "in_progress"
    needs_input = "needs_input"
    done = "done"


class EventType(StrEnum):
    client_request = "client_request"
    task_created = "task_created"
    task_assigned = "task_assigned"
    status_changed = "status_changed"
    agent_update = "agent_update"
    question = "question"
    answer = "answer"


class AgentKind(StrEnum):
    claude_code = "claude_code"
    opencode = "opencode"
    grok_build = "grok_build"
    mock = "mock"


class Project(BaseModel):
    id: UUID
    name: str
    client: str
    client_request: str


class Person(BaseModel):
    id: UUID
    name: str


class Agent(BaseModel):
    id: UUID
    kind: AgentKind
    name: str
    owner_id: UUID | None = None
    current_task_id: UUID | None = None
    now_doing: str | None = None
    last_seen: datetime | None = None
    online: bool
    plan: list[str] = Field(default_factory=list)
    plan_step: int | None = None
    recent_updates: list["Event"] = Field(default_factory=list)
    recent_notes: list["Note"] = Field(default_factory=list)


class Task(BaseModel):
    id: UUID
    title: str
    assignee_id: UUID | None = None
    agent_id: UUID | None = None
    status: TaskStatus
    summary: str | None = None
    updated_at: datetime


class Question(BaseModel):
    id: UUID
    task_id: UUID
    agent_id: UUID | None = None
    text: str
    options: list[str]
    answer: str | None = None
    answered_by: UUID | None = None
    answered_at: datetime | None = None
    created_at: datetime


class Note(BaseModel):
    id: UUID
    agent_id: UUID
    task_id: UUID | None = None
    author_id: UUID | None = None
    text: str
    created_at: datetime
    delivered_at: datetime | None = None


class Event(BaseModel):
    id: int
    type: EventType
    task_id: UUID | None = None
    actor_person_id: UUID | None = None
    actor_agent_id: UUID | None = None
    payload: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class ProjectView(BaseModel):
    """Everything the project screen needs in one response.

    recent_events is newest first and holds at most 20 events.
    open_questions are questions that have no answer yet.
    """

    project: Project
    people: list[Person]
    agents: list[Agent]
    tasks: list[Task]
    open_questions: list[Question]
    recent_events: list[Event]

    @field_validator("recent_events")
    @classmethod
    def at_most_twenty(cls, events: list[Event]) -> list[Event]:
        if len(events) > 20:
            raise ValueError("recent_events contains at most 20 events")
        return events


class CreateTask(BaseModel):
    title: str
    assignee_id: UUID | None = None
    agent_id: UUID | None = None

    @field_validator("title")
    @classmethod
    def title_not_blank(cls, title: str) -> str:
        if len(title.strip()) == 0:
            raise ValueError("title must not be blank")
        return title


class UpdateTask(BaseModel):
    assignee_id: UUID | None = None
    agent_id: UUID | None = None
    status: TaskStatus | None = None


class AnswerQuestion(BaseModel):
    answer: str
    answered_by: UUID


class SendNote(BaseModel):
    text: str
    author_id: UUID


class MyTask(BaseModel):
    task: Task | None
    client_request: str
    question_id: UUID | None = None
    next_action: str = ""
    team_notes: list[Note] = Field(default_factory=list)


class AskResult(BaseModel):
    status: Literal["answered", "call_again"]
    question_id: UUID
    answer: str | None = None
    next_action: str = ""
    team_notes: list[Note] = Field(default_factory=list)


class ProgressResult(BaseModel):
    next_action: str
    team_notes: list[Note]


class NextTaskResult(BaseModel):
    status: Literal["assigned", "call_again"]
    task: Task | None = None
    next_action: str = ""


class Ok(BaseModel):
    ok: bool
    next_action: str = ""


class AgentHealth(BaseModel):
    """Heartbeat for one agent.

    online uses the same one-minute window as Agent.online.
    stale means last_seen is missing or older than the requested timeout.
    disconnected_while_working means the heartbeat is stale while the current
    task is still in_progress or needs_input.
    """

    agent_id: UUID
    name: str
    kind: AgentKind
    last_seen: datetime | None = None
    online: bool
    stale: bool
    current_task_id: UUID | None = None
    task_status: TaskStatus | None = None
    now_doing: str | None = None
    disconnected_while_working: bool


class AgentHealthReport(BaseModel):
    agents: list[AgentHealth]
    stale_agents: list[AgentHealth]
    disconnected_while_working: list[AgentHealth]
    stuck_tasks: list[Task]
