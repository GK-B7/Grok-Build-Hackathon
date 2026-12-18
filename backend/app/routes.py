"""HTTP endpoints. They validate with the contract and call db.py only."""

from uuid import UUID

from fastapi import APIRouter, Query

from app import db
from app.schemas import (
    AgentHealthReport,
    AnswerQuestion,
    CreateTask,
    Note,
    ProjectView,
    Question,
    SendNote,
    Task,
    UpdateTask,
)

router = APIRouter()


@router.get("/projects/{project_id}", response_model=ProjectView)
def read_project(project_id: UUID) -> ProjectView:
    return db.get_project_view(project_id)


@router.post("/projects/{project_id}/tasks", response_model=Task)
def post_task(project_id: UUID, body: CreateTask) -> Task:
    return db.create_task(project_id, body)


@router.patch("/tasks/{task_id}", response_model=Task)
def patch_task(task_id: UUID, body: UpdateTask) -> Task:
    return db.update_task(task_id, body)


@router.post("/questions/{question_id}/answer", response_model=Question)
def post_answer(question_id: UUID, body: AnswerQuestion) -> Question:
    return db.answer_question(question_id, body)


@router.post("/agents/{agent_id}/notes", response_model=Note)
def post_note(agent_id: UUID, body: SendNote) -> Note:
    return db.add_note(agent_id, body)


@router.get("/health/agents", response_model=AgentHealthReport)
def read_agent_health(
    timeout_seconds: int = Query(default=60, ge=1, le=3600),
    timeout_minutes: int = Query(default=10, ge=1, le=1440),
) -> AgentHealthReport:
    return db.agent_health_report(timeout_seconds, timeout_minutes)
