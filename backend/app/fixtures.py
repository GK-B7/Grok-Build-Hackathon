"""Lindenhof demo data.

Fixed ids so the UI, the API, and the agent smoke test all talk about the
same project. Phase 1 never reads the database.
"""

from datetime import datetime, timezone
from uuid import UUID

from app.schemas import (
    Agent,
    AgentKind,
    Event,
    EventType,
    Note,
    Person,
    Project,
    ProjectView,
    Question,
    Task,
    TaskStatus,
)

PROJECT_ID = UUID("00000000-0000-0000-0000-000000000001")
LENA_ID = UUID("00000000-0000-0000-0000-000000000011")
TOM_ID = UUID("00000000-0000-0000-0000-000000000012")
SARA_ID = UUID("00000000-0000-0000-0000-000000000013")
GROK_ID = UUID("00000000-0000-0000-0000-000000000021")
CLAUDE_ID = UUID("00000000-0000-0000-0000-000000000022")
OPENCODE_ID = UUID("00000000-0000-0000-0000-000000000023")
TASK_MAILBOX_ID = UUID("00000000-0000-0000-0000-000000000031")
TASK_SORT_ID = UUID("00000000-0000-0000-0000-000000000032")
TASK_DRAFTS_ID = UUID("00000000-0000-0000-0000-000000000033")
TASK_TEST_ID = UUID("00000000-0000-0000-0000-000000000034")
QUESTION_ID = UUID("00000000-0000-0000-0000-000000000041")
NOTE_ID = UUID("00000000-0000-0000-0000-000000000051")

CLIENT_REQUEST = (
    "We want an email module: incoming tenant emails are sorted automatically, "
    "and replies are drafted from our knowledge base."
)


def _at(hour: int, minute: int) -> datetime:
    return datetime(2026, 12, 18, hour, minute, tzinfo=timezone.utc)


PROJECT = Project(
    id=PROJECT_ID,
    name="Email module",
    client="Hausverwaltung Lindenhof",
    client_request=CLIENT_REQUEST,
)

PEOPLE = [
    Person(id=LENA_ID, name="Lena"),
    Person(id=TOM_ID, name="Tom"),
    Person(id=SARA_ID, name="Sara"),
]

AGENTS = [
    Agent(
        id=GROK_ID,
        kind=AgentKind.grok_build,
        name="Grok Build (Lena)",
        owner_id=LENA_ID,
        current_task_id=None,
        now_doing=None,
        last_seen=_at(10, 5),
        online=True,
        plan=["Connect the mailbox", "Confirm mail is arriving"],
        plan_step=None,
    ),
    Agent(
        id=CLAUDE_ID,
        kind=AgentKind.claude_code,
        name="Claude Code (Tom)",
        owner_id=TOM_ID,
        current_task_id=TASK_SORT_ID,
        now_doing="Writing the sorting rules",
        last_seen=_at(11, 55),
        online=True,
        plan=[
            "Group mail by topic",
            "Write the sorting rules",
            "Check a sample of tenant mail",
        ],
        plan_step=1,
    ),
    Agent(
        id=OPENCODE_ID,
        kind=AgentKind.opencode,
        name="OpenCode (Sara)",
        owner_id=SARA_ID,
        current_task_id=TASK_DRAFTS_ID,
        now_doing="Waiting for Sara's answer",
        last_seen=_at(11, 58),
        online=True,
        plan=[
            "Read the knowledge base",
            "Draft replies",
            "Ask Sara when a rule is missing",
        ],
        plan_step=2,
    ),
]

TASKS = [
    Task(
        id=TASK_MAILBOX_ID,
        title="Connect the shared mailbox",
        assignee_id=LENA_ID,
        agent_id=GROK_ID,
        status=TaskStatus.done,
        summary="The shared mailbox is connected and receiving tenant mail.",
        updated_at=_at(10, 5),
    ),
    Task(
        id=TASK_SORT_ID,
        title="Sort incoming tenant emails",
        assignee_id=TOM_ID,
        agent_id=CLAUDE_ID,
        status=TaskStatus.in_progress,
        summary=None,
        updated_at=_at(11, 40),
    ),
    Task(
        id=TASK_DRAFTS_ID,
        title="Reply drafts from the knowledge base",
        assignee_id=SARA_ID,
        agent_id=OPENCODE_ID,
        status=TaskStatus.needs_input,
        summary=None,
        updated_at=_at(11, 50),
    ),
    Task(
        id=TASK_TEST_ID,
        title="Test with 50 real tenant emails",
        assignee_id=LENA_ID,
        agent_id=None,
        status=TaskStatus.up_next,
        summary=None,
        updated_at=_at(9, 20),
    ),
]

OPEN_QUESTION = Question(
    id=QUESTION_ID,
    task_id=TASK_DRAFTS_ID,
    agent_id=OPENCODE_ID,
    text="Repair requests: write a reply draft, or only forward them to the caretaker?",
    options=["Write a reply draft", "Only forward to the caretaker"],
    answer=None,
    answered_by=None,
    answered_at=None,
    created_at=_at(11, 50),
)

OPEN_NOTE = Note(
    id=NOTE_ID,
    agent_id=OPENCODE_ID,
    task_id=TASK_DRAFTS_ID,
    author_id=SARA_ID,
    text="Ask me before a reply promises a repair date.",
    created_at=_at(11, 52),
    delivered_at=None,
)

EVENTS = [
    Event(
        id=1,
        type=EventType.client_request,
        payload={"text": CLIENT_REQUEST},
        created_at=_at(9, 0),
    ),
    Event(
        id=2,
        type=EventType.task_created,
        task_id=TASK_MAILBOX_ID,
        actor_person_id=LENA_ID,
        payload={"title": "Connect the shared mailbox"},
        created_at=_at(9, 5),
    ),
    Event(
        id=3,
        type=EventType.task_created,
        task_id=TASK_SORT_ID,
        actor_person_id=TOM_ID,
        payload={"title": "Sort incoming tenant emails"},
        created_at=_at(9, 10),
    ),
    Event(
        id=4,
        type=EventType.task_created,
        task_id=TASK_DRAFTS_ID,
        actor_person_id=SARA_ID,
        payload={"title": "Reply drafts from the knowledge base"},
        created_at=_at(9, 15),
    ),
    Event(
        id=5,
        type=EventType.task_created,
        task_id=TASK_TEST_ID,
        actor_person_id=LENA_ID,
        payload={"title": "Test with 50 real tenant emails"},
        created_at=_at(9, 20),
    ),
    Event(
        id=6,
        type=EventType.agent_update,
        task_id=TASK_MAILBOX_ID,
        actor_agent_id=GROK_ID,
        payload={"text": "The shared mailbox is connected."},
        created_at=_at(10, 5),
    ),
    Event(
        id=7,
        type=EventType.agent_update,
        task_id=TASK_SORT_ID,
        actor_agent_id=CLAUDE_ID,
        payload={"text": "Writing the sorting rules."},
        created_at=_at(11, 40),
    ),
    Event(
        id=8,
        type=EventType.question,
        task_id=TASK_DRAFTS_ID,
        actor_agent_id=OPENCODE_ID,
        payload={"question_id": str(QUESTION_ID), "text": OPEN_QUESTION.text},
        created_at=_at(11, 50),
    ),
    Event(
        id=9,
        type=EventType.agent_update,
        task_id=TASK_DRAFTS_ID,
        actor_agent_id=OPENCODE_ID,
        payload={"text": "Waiting for Sara's answer on repair requests."},
        created_at=_at(11, 56),
    ),
]


def recent_updates_for(agent_id: UUID) -> list[Event]:
    """Last five agent_update events for this agent, newest first."""
    matched = [
        event
        for event in EVENTS
        if event.type == EventType.agent_update and event.actor_agent_id == agent_id
    ]
    matched.sort(key=lambda event: event.created_at, reverse=True)
    return matched[:5]


def decorate_agent(agent: Agent) -> Agent:
    """Copy an agent and attach its recent updates."""
    return agent.model_copy(update={"recent_updates": recent_updates_for(agent.id)})


def project_view() -> ProjectView:
    """Return the demo project, newest events first, capped at 20."""
    recent = sorted(EVENTS, key=lambda event: event.created_at, reverse=True)[:20]
    return ProjectView(
        project=PROJECT,
        people=list(PEOPLE),
        agents=[decorate_agent(agent) for agent in AGENTS],
        tasks=list(TASKS),
        open_questions=[OPEN_QUESTION],
        recent_events=recent,
    )
