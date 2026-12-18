"""A scripted stand-in for an LLM.

The default demo needs no API key: each Pydantic AI agent runs on a
FunctionModel whose "thinking" is the script below. The script still goes
through the real agent loop: every step is a tool call to the real MCP
server (or to the local work_on tool), and every decision reads the tool's
real result, such as next_action, status, question_id and team_notes.
"""

import json
import re
from collections.abc import AsyncGenerator
from typing import Any

from pydantic_ai import ModelMessage, ModelRequest, ModelResponse, TextPart, ToolCallPart
from pydantic_ai.messages import RetryPromptPart, ToolReturnPart
from pydantic_ai.models.function import AgentInfo, FunctionModel

from personas import Persona, Playbook

QUESTION_ID = re.compile(r"question_id=([0-9a-fA-F-]{36})")

# What the script yields: a tool call (name, args) or the final text.
Call = tuple[str, dict[str, Any]]
Script = AsyncGenerator[Call | str, dict[str, Any]]


def _as_dict(content: Any) -> dict[str, Any]:
    """Tool results come back as a dict or as JSON text, depending on the tool."""
    if isinstance(content, dict):
        return content
    if isinstance(content, str):
        try:
            loaded = json.loads(content)
        except json.JSONDecodeError:
            return {"text": content}
        return loaded if isinstance(loaded, dict) else {"value": loaded}
    if hasattr(content, "model_dump"):
        return content.model_dump()
    return {"value": content}


def _note_texts(result: dict[str, Any]) -> list[str]:
    notes = result.get("team_notes") or []
    return [n.get("text", "") if isinstance(n, dict) else str(n) for n in notes if n]


async def work_script(persona: Persona, ask_team: bool = True) -> Script:
    """One agent run: get a task, plan, fake the work, ask, finish, wait.

    With ask_team False (autopilot) the agent makes the call itself with the
    first option and says so on the board, so nobody has to answer.
    """
    notes: list[str] = []

    async def ask(text: str, options: list[str], question_id: str | None = None):
        """Ask the team and keep waiting until someone answers in the UI."""
        args: dict[str, Any] = {"question": text, "options": options}
        if question_id:
            args["question_id"] = question_id
        while True:
            result = yield ("ask_question", args)
            notes.extend(_note_texts(result))
            if result.get("status") == "answered":
                yield ("__answer__", {"answer": result.get("answer") or ""})
                return
            args = {"question": text, "options": options, "question_id": result.get("question_id")}

    mine = yield ("get_my_task", {})
    notes.extend(_note_texts(mine))
    task = mine.get("task")
    while not task:
        result = yield ("wait_for_next_task", {})
        if result.get("status") == "assigned":
            mine = yield ("get_my_task", {})
            notes.extend(_note_texts(mine))
            task = mine.get("task")

    playbook: Playbook = persona.playbook_for(task.get("title", ""))
    answers: list[str] = []

    # A task can already be waiting on the team (Sara's seeded question).
    # Then pick up that question and continue after the step that asked it.
    open_id = mine.get("question_id")
    if not open_id:
        found = QUESTION_ID.search(mine.get("next_action") or "")
        open_id = found.group(1) if found else None
    start = 0
    if open_id:
        asking = next((i for i, s in enumerate(playbook.steps) if s.question), None)
        question = playbook.steps[asking].question if asking is not None else None
        text = question.text if question else "Waiting on the team's answer"
        options = question.options if question else ["Yes", "No"]
        gen = ask(text, options, open_id)
        sent = None
        while True:
            call = await gen.asend(sent)
            if call[0] == "__answer__":
                answer = call[1]["answer"]
                break
            sent = yield call
        answers.append(answer)
        follow = question.follow_up if question else "Continuing with: {answer}"
        start = (asking + 1) if asking is not None else 0
        yield ("share_plan", {"steps": playbook.plan})
        yield (
            "report_progress",
            {
                "step": follow.format(answer=answer)[:120],
                "detail": "The team answered, so the work goes on.",
                "plan_step": start if start else 1,
            },
        )
    else:
        yield ("share_plan", {"steps": playbook.plan})

    for index in range(start, len(playbook.steps)):
        step = playbook.steps[index]
        plan_step = index + 1
        for beat in step.beats:
            result = yield (
                "report_progress",
                {"step": beat.line, "detail": beat.detail, "plan_step": plan_step},
            )
            notes.extend(_note_texts(result))
            while notes:
                note = notes.pop(0)
                yield (
                    "report_progress",
                    {
                        "step": f"Following the team note: {note}"[:120],
                        "detail": f"Got it. I will apply this from now on: {note}",
                        "plan_step": plan_step,
                    },
                )
            yield ("work_on", {"what": beat.line, "seconds": beat.seconds})

        if step.question and not ask_team:
            choice = step.question.options[0]
            answers.append(choice)
            yield (
                "report_progress",
                {
                    "step": step.question.follow_up.format(answer=choice)[:120],
                    "detail": f"Decided myself so the work keeps moving: {choice}. Send me a note to change it.",
                    "plan_step": plan_step,
                },
            )
        elif step.question:
            gen = ask(step.question.text, step.question.options)
            sent = None
            while True:
                call = await gen.asend(sent)
                if call[0] == "__answer__":
                    answer = call[1]["answer"]
                    break
                sent = yield call
            answers.append(answer)
            yield (
                "report_progress",
                {
                    "step": step.question.follow_up.format(answer=answer)[:120],
                    "detail": f"The team chose: {answer}",
                    "plan_step": plan_step,
                },
            )

    extra = "".join(f" Decision: {a}." for a in answers)
    yield ("finish_task", {"summary": playbook.summary.format(answers=extra)})
    yield f"Finished {task.get('title')}"


class ScriptedBrain:
    """FunctionModel callable that feeds tool results into work_script."""

    def __init__(self, persona: Persona, ask_team: bool = True):
        self.persona = persona
        self.ask_team = ask_team
        self.script: Script | None = None

    async def __call__(self, messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
        if self.script is None:
            self.script = work_script(self.persona, self.ask_team)
            nxt = await self.script.__anext__()
        else:
            nxt = await self.script.asend(self._last_result(messages))
        if isinstance(nxt, str):
            self.script = None
            return ModelResponse(parts=[TextPart(nxt)])
        name, args = nxt
        return ModelResponse(parts=[ToolCallPart(name, args)])

    @staticmethod
    def _last_result(messages: list[ModelMessage]) -> dict[str, Any]:
        last = messages[-1]
        if isinstance(last, ModelRequest):
            for part in last.parts:
                if isinstance(part, ToolReturnPart):
                    return _as_dict(part.content)
                if isinstance(part, RetryPromptPart):
                    return {"error": part.model_response()}
        return {}


def scripted_model(persona: Persona, ask_team: bool = True) -> FunctionModel:
    return FunctionModel(ScriptedBrain(persona, ask_team), model_name=f"scripted-{persona.key}")
