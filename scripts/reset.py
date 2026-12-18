"""Wipe the demo tables and load the Lindenhof seed.

Uses the Supabase API (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or
SUPABASE_SECRET_KEY). Safe to run any number of times. Does not print secrets.

The ids match backend/app/fixtures.py. The live agent_tokens table allows one
token per agent. Tokens: grok-build-lena, claude-code-tom, sara-opencode, mock-agent.
"""

import os
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECT_ID = "00000000-0000-0000-0000-000000000001"
# Used only so PostgREST will accept a delete. It is not a real row id.
_ANY = "ffffffff-ffff-ffff-ffff-ffffffffffff"
LENA = "00000000-0000-0000-0000-000000000011"
TOM = "00000000-0000-0000-0000-000000000012"
SARA = "00000000-0000-0000-0000-000000000013"
GROK = "00000000-0000-0000-0000-000000000021"
CLAUDE = "00000000-0000-0000-0000-000000000022"
OPENCODE = "00000000-0000-0000-0000-000000000023"
MOCK = "00000000-0000-0000-0000-000000000024"
TASK_MAILBOX = "00000000-0000-0000-0000-000000000031"
TASK_SORT = "00000000-0000-0000-0000-000000000032"
TASK_DRAFTS = "00000000-0000-0000-0000-000000000033"
TASK_TEST = "00000000-0000-0000-0000-000000000034"
QUESTION = "00000000-0000-0000-0000-000000000041"
CLIENT_REQUEST = (
    "We want an email module: incoming tenant emails are sorted automatically, "
    "and replies are drafted from our knowledge base."
)


def load_env(path: Path) -> None:
    if not path.is_file():
        return
    for raw in path.read_text().splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def client():
    load_env(ROOT / ".env")
    url = os.environ.get("SUPABASE_URL", "")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_SECRET_KEY", "")
    if not url or not key:
        raise SystemExit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env")
    from supabase import create_client

    return create_client(url, key)


def _wipe(sb) -> None:
    # Break the task/agent cycle before deleting rows.
    sb.table("agents").update({"current_task_id": None}).neq("id", _ANY).execute()
    sb.table("tasks").update({"agent_id": None}).neq("id", _ANY).execute()
    sb.table("agent_notes").delete().neq("id", _ANY).execute()
    sb.table("events").delete().neq("id", -1).execute()
    sb.table("questions").delete().neq("id", _ANY).execute()
    sb.table("agent_tokens").delete().neq("agent_id", _ANY).execute()
    sb.table("tasks").delete().neq("id", _ANY).execute()
    sb.table("agents").delete().neq("id", _ANY).execute()
    sb.table("people").delete().neq("id", _ANY).execute()
    sb.table("projects").delete().neq("id", _ANY).execute()


def _seed(sb) -> None:
    now = datetime.now(timezone.utc).isoformat()
    sb.table("projects").insert(
        {
            "id": PROJECT_ID,
            "name": "Email module",
            "client": "Hausverwaltung Lindenhof",
            "client_request": CLIENT_REQUEST,
        }
    ).execute()
    sb.table("people").insert(
        [
            {"id": LENA, "project_id": PROJECT_ID, "name": "Lena"},
            {"id": TOM, "project_id": PROJECT_ID, "name": "Tom"},
            {"id": SARA, "project_id": PROJECT_ID, "name": "Sara"},
        ]
    ).execute()
    sb.table("agents").insert(
        [
            {
                "id": GROK,
                "project_id": PROJECT_ID,
                "kind": "grok_build",
                "name": "Grok Build (Lena)",
                "owner_id": LENA,
                "now_doing": None,
                "last_seen": now,
                "plan": [],
                "plan_step": None,
            },
            {
                "id": CLAUDE,
                "project_id": PROJECT_ID,
                "kind": "claude_code",
                "name": "Claude Code (Tom)",
                "owner_id": TOM,
                "now_doing": "Writing the sorting rules",
                "last_seen": now,
                "plan": [
                    "Read 20 sample tenant emails",
                    "Find the main categories",
                    "Write the sorting rules",
                    "Test the rules on the samples",
                ],
                "plan_step": 3,
            },
            {
                "id": OPENCODE,
                "project_id": PROJECT_ID,
                "kind": "opencode",
                "name": "OpenCode (Sara)",
                "owner_id": SARA,
                "now_doing": "Waiting for Sara's answer",
                "last_seen": now,
                "plan": [
                    "Read the knowledge base",
                    "Draft reply templates",
                    "Handle repair requests",
                    "Test drafts on sample emails",
                ],
                "plan_step": 3,
            },
            {
                "id": MOCK,
                "project_id": PROJECT_ID,
                "kind": "mock",
                "name": "Mock",
                "owner_id": None,
                "now_doing": None,
                "last_seen": now,
                "plan": [],
            },
        ]
    ).execute()
    sb.table("tasks").insert(
        [
            {
                "id": TASK_MAILBOX,
                "project_id": PROJECT_ID,
                "title": "Connect the shared mailbox",
                "assignee_id": LENA,
                "agent_id": GROK,
                "status": "done",
                "summary": "The shared mailbox is connected and receiving tenant mail.",
                "updated_at": "2026-12-18T10:05:00+00:00",
            },
            {
                "id": TASK_SORT,
                "project_id": PROJECT_ID,
                "title": "Sort incoming tenant emails",
                "assignee_id": TOM,
                "agent_id": CLAUDE,
                "status": "in_progress",
                "summary": None,
                "updated_at": "2026-12-18T11:40:00+00:00",
            },
            {
                "id": TASK_DRAFTS,
                "project_id": PROJECT_ID,
                "title": "Reply drafts from the knowledge base",
                "assignee_id": SARA,
                "agent_id": OPENCODE,
                "status": "needs_input",
                "summary": None,
                "updated_at": "2026-12-18T11:50:00+00:00",
            },
            {
                "id": TASK_TEST,
                "project_id": PROJECT_ID,
                "title": "Test with 50 real tenant emails",
                "assignee_id": LENA,
                "agent_id": None,
                "status": "up_next",
                "summary": None,
                "updated_at": "2026-12-18T09:20:00+00:00",
            },
        ]
    ).execute()
    sb.table("agents").update({"current_task_id": TASK_SORT}).eq("id", CLAUDE).execute()
    sb.table("agents").update({"current_task_id": TASK_DRAFTS}).eq("id", OPENCODE).execute()
    sb.table("questions").insert(
        {
            "id": QUESTION,
            "project_id": PROJECT_ID,
            "task_id": TASK_DRAFTS,
            "agent_id": OPENCODE,
            "text": "Repair requests: write a reply draft, or only forward them to the caretaker?",
            "options": ["Write a reply draft", "Only forward to the caretaker"],
            "answer": None,
            "answered_by": None,
            "answered_at": None,
            "created_at": "2026-12-18T11:50:00+00:00",
        }
    ).execute()
    sb.table("events").insert(
        [
            {
                "project_id": PROJECT_ID,
                "type": "client_request",
                "payload": {"text": CLIENT_REQUEST},
                "created_at": "2026-12-18T09:00:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "task_created",
                "task_id": TASK_MAILBOX,
                "actor_person_id": LENA,
                "payload": {"title": "Connect the shared mailbox"},
                "created_at": "2026-12-18T09:05:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "task_created",
                "task_id": TASK_SORT,
                "actor_person_id": TOM,
                "payload": {"title": "Sort incoming tenant emails"},
                "created_at": "2026-12-18T09:10:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "task_created",
                "task_id": TASK_DRAFTS,
                "actor_person_id": SARA,
                "payload": {"title": "Reply drafts from the knowledge base"},
                "created_at": "2026-12-18T09:15:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "task_created",
                "task_id": TASK_TEST,
                "actor_person_id": LENA,
                "payload": {"title": "Test with 50 real tenant emails"},
                "created_at": "2026-12-18T09:20:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "question",
                "task_id": TASK_DRAFTS,
                "actor_agent_id": OPENCODE,
                "payload": {
                    "question_id": QUESTION,
                    "text": "Repair requests: write a reply draft, or only forward them to the caretaker?",
                },
                "created_at": "2026-12-18T11:50:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "agent_update",
                "task_id": TASK_SORT,
                "actor_agent_id": CLAUDE,
                "payload": {
                    "step": "Reading 20 sample tenant emails",
                    "detail": "Pulling the latest mail from the shared mailbox.",
                    "plan_step": 1,
                },
                "created_at": "2026-12-18T11:10:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "agent_update",
                "task_id": TASK_SORT,
                "actor_agent_id": CLAUDE,
                "payload": {
                    "step": "Finding the main categories",
                    "detail": "Most mail is repairs, rent, or complaints.",
                    "plan_step": 2,
                },
                "created_at": "2026-12-18T11:25:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "agent_update",
                "task_id": TASK_SORT,
                "actor_agent_id": CLAUDE,
                "payload": {
                    "step": "Writing the sorting rules",
                    "detail": "Rules for repairs, rent and complaints; repairs are 30% of the samples.",
                    "plan_step": 3,
                },
                "created_at": "2026-12-18T11:40:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "agent_update",
                "task_id": TASK_DRAFTS,
                "actor_agent_id": OPENCODE,
                "payload": {
                    "step": "Reading the knowledge base",
                    "detail": "House rules and the repair policy are in the handbook.",
                    "plan_step": 1,
                },
                "created_at": "2026-12-18T11:15:00+00:00",
            },
            {
                "project_id": PROJECT_ID,
                "type": "agent_update",
                "task_id": TASK_DRAFTS,
                "actor_agent_id": OPENCODE,
                "payload": {
                    "step": "Drafting reply templates",
                    "detail": "Templates for rent questions are ready; repairs still need a decision.",
                    "plan_step": 2,
                },
                "created_at": "2026-12-18T11:35:00+00:00",
            },
        ]
    ).execute()
    sb.table("agent_tokens").insert(
        [
            {"token": "grok-build-lena", "agent_id": GROK},
            {"token": "claude-code-tom", "agent_id": CLAUDE},
            {"token": "sara-opencode", "agent_id": OPENCODE},
            {"token": "mock-agent", "agent_id": MOCK},
        ]
    ).execute()


def _check(sb) -> None:
    expected = {
        "projects": 1,
        "people": 3,
        "agents": 4,
        "tasks": 4,
        "questions": 1,
        "events": 11,
        "agent_tokens": 4,
    }
    for table, count in expected.items():
        found = len(sb.table(table).select("*").execute().data or [])
        if found != count:
            raise SystemExit(f"{table} has {found} rows, expected {count}")
    open_questions = sb.table("questions").select("id").is_("answer", "null").execute().data or []
    if len(open_questions) != 1:
        raise SystemExit(f"expected 1 open question, found {len(open_questions)}")


def main() -> None:
    sb = client()
    _wipe(sb)
    _seed(sb)
    _check(sb)
    print("Reset Lindenhof seed.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
