"""Keeps the demo moving without anyone at the keyboard.

The team's side of the demo, done through the same REST API the web app uses:

- When an agent has nothing to do, give it work: first an unassigned task of
  its owner (Lena's seeded "Test with 50 real tenant emails"), then the next
  task from the persona's backlog.
- If a question to this agent stays open (Sara's seeded question), answer it
  with the first option after a short delay, so the audience still sees the
  card before it is resolved.

The agents themselves still only talk MCP.
"""

import asyncio
import json
import os
import time
import urllib.request
from typing import Any

from personas import Persona

PROJECT_ID = "00000000-0000-0000-0000-000000000001"


def api_url(mcp_url: str) -> str:
    explicit = os.environ.get("API_URL")
    if explicit:
        return explicit.rstrip("/")
    base = mcp_url.rstrip("/")
    return base[: -len("/mcp")] if base.endswith("/mcp") else base


class Autopilot:
    def __init__(self, persona: Persona, base_url: str, say):
        self.persona = persona
        self.base = base_url
        self.say = say
        self.first_seen: dict[str, float] = {}

    def _call(self, method: str, path: str, body: dict[str, Any] | None = None) -> Any:
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(
            f"{self.base}{path}",
            data=data,
            method=method,
            headers={"Content-Type": "application/json"},
        )
        with urllib.request.urlopen(request, timeout=20) as response:
            return json.loads(response.read() or b"null")

    async def _api(self, method: str, path: str, body: dict[str, Any] | None = None) -> Any:
        return await asyncio.to_thread(self._call, method, path, body)

    async def _state(self) -> tuple[dict[str, Any], dict[str, Any] | None]:
        view = await self._api("GET", f"/projects/{PROJECT_ID}")
        agent = next((a for a in view["agents"] if a["name"] == self.persona.name), None)
        return view, agent

    async def ensure_task(self) -> None:
        """Give the agent a task if it has none that is still open."""
        view, agent = await self._state()
        if agent is None:
            self.say(self.persona, f"autopilot: no agent named {self.persona.name} in the project")
            return
        tasks = view["tasks"]
        if any(t["agent_id"] == agent["id"] and t["status"] != "done" for t in tasks):
            return

        owner = agent.get("owner_id")
        waiting = next(
            (
                t
                for t in tasks
                if t["status"] == "up_next" and t["agent_id"] is None and owner and t["assignee_id"] == owner
            ),
            None,
        )
        if waiting:
            await self._api("PATCH", f"/tasks/{waiting['id']}", {"agent_id": agent["id"]})
            self.say(self.persona, f"autopilot: assigned “{waiting['title']}” to {self.persona.name}")
            return

        title = self._next_title({t["title"] for t in tasks})
        if not title:
            return
        await self._api(
            "POST",
            f"/projects/{PROJECT_ID}/tasks",
            {"title": title, "assignee_id": owner, "agent_id": agent["id"]},
        )
        self.say(self.persona, f"autopilot: new task “{title}” for {self.persona.name}")

    def _next_title(self, existing: set[str]) -> str | None:
        backlog = self.persona.backlog
        if not backlog:
            return None
        for round_no in range(1, 100):
            for title in backlog:
                name = title if round_no == 1 else f"{title} (round {round_no})"
                if name not in existing:
                    return name
        return None

    async def answer_open_questions(self, after: float) -> None:
        """Forever: answer this agent's open questions once they are `after` seconds old."""
        while True:
            await asyncio.sleep(5)
            try:
                view, agent = await self._state()
                if agent is None:
                    continue
                now = time.monotonic()
                for question in view["open_questions"]:
                    if question["agent_id"] != agent["id"]:
                        continue
                    seen = self.first_seen.setdefault(question["id"], now)
                    if now - seen < after or not agent.get("owner_id"):
                        continue
                    options = question.get("options") or []
                    answer = options[0] if options else "Go ahead with your best judgement"
                    await self._api(
                        "POST",
                        f"/questions/{question['id']}/answer",
                        {"answer": answer, "answered_by": agent["owner_id"]},
                    )
                    self.say(self.persona, f"autopilot: answered “{question['text']}” → {answer}")
            except Exception as exc:  # keep watching; the API may restart
                self.say(self.persona, f"autopilot: {exc!r}")
