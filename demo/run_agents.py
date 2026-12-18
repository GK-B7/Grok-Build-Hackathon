"""Run the Lindenhof demo agents as Pydantic AI agents on the real MCP server.

Each agent is a pydantic_ai.Agent with two toolsets:

- the Beyond the Terminal MCP server, with the agent's seeded bearer token
- a local work_on tool that only sleeps, standing in for real coding work

By default the agents run on a scripted model, so no API key is needed and the
demo is the same every time. Pass --model to let a real LLM drive the same
tools, for example --model xai:grok-4-1-fast-non-reasoning (needs XAI_API_KEY).

Start the API, reset the seed, then from this folder:

    uv run python run_agents.py
    uv run python run_agents.py --speed 3
    uv run python run_agents.py --only sara --only lena
    uv run python run_agents.py --model xai:grok-4-1-fast-non-reasoning
"""

import argparse
import asyncio
import os
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

os.environ.setdefault("PYDANTIC_AI_NO_BANNER", "1")
os.environ.setdefault("PYDANTIC_AI_NO_VERSION_CHECK", "1")

from pydantic_ai import Agent, ModelRetry, RunContext
from pydantic_ai.mcp import MCPToolset
from pydantic_ai.usage import UsageLimits

from autopilot import Autopilot, api_url
from brain import _as_dict, scripted_model
from personas import PERSONAS, Persona

def _load_env() -> None:
    """Read demo/.env, then the repo's .env, without overriding the shell."""
    here = Path(__file__).resolve().parent
    for path in (here / ".env", here.parent / ".env"):
        if not path.is_file():
            continue
        for raw in path.read_text().splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_env()
MCP_URL = os.environ.get("MCP_URL", "http://localhost:8000/mcp")
RESET = "\033[0m"
DIM = "\033[2m"

INSTRUCTIONS = """\
You are {name}, the coding agent of {owner} on the Lindenhof email-module project.
{style}

This is a demo. You never write real code. When a step needs work, call
work_on with a short description and how many seconds it takes (5 to 15).
Everything else goes through the team's MCP tools: call get_my_task first,
then share_plan, then report_progress before every step, in plain words for
the team. If a decision is the team's to make, call ask_question and keep
calling it with the same question_id until it is answered. Follow team_notes
and confirm them in your next report_progress. When the task is done, call
finish_task. Always follow next_action.

If you have no task, call wait_for_next_task (it waits for you), then get_my_task.
{decide}
After finish_task, end the run with a one-line summary.

When your task matches one of these, use this plan and these findings:
{playbooks}
"""


@dataclass
class Deps:
    persona: Persona
    speed: float
    # What this run has done so far, so the harness can keep an LLM on track.
    has_task: bool = False
    finished: bool = False
    # question ids the server handed out; a model must not invent one.
    question_ids: set[str] = field(default_factory=set)


def say(persona: Persona, text: str, dim: bool = False) -> None:
    style = DIM if dim else ""
    print(f"{persona.color}{persona.key:>5}{RESET} {style}{text}{RESET}", flush=True)


def _brief(args: dict[str, Any]) -> str:
    for key in ("step", "question", "summary", "what"):
        if args.get(key):
            return str(args[key])
    if "steps" in args:
        return " → ".join(args["steps"])
    return ""


def _describe_playbooks(persona: Persona) -> str:
    if not persona.playbooks:
        return "- (no fixed playbook: make a short sensible plan for any task)"
    lines = []
    for pb in persona.playbooks:
        lines.append(f'- Task title containing "{pb.match}":')
        for step in pb.steps:
            lines.append(f"  * {step.title}: " + " / ".join(b.detail for b in step.beats))
            if step.question:
                lines.append(
                    f"    then ask: {step.question.text} options {step.question.options}"
                )
    return "\n".join(lines)


def build_agent(persona: Persona, model: str | None, autopilot: bool = False) -> Agent[Deps, str]:
    async def guarded_call(ctx: RunContext[Deps], call_tool, name: str, args: dict[str, Any]):
        """Log every MCP call and keep the agent on the protocol.

        ask_question and wait_for_next_task return call_again after ~25 s. The
        harness keeps calling them until there is an answer or a task, so a
        model cannot give up on a question or wander off while waiting.
        """
        deps = ctx.deps
        if name == "wait_for_next_task" and deps.finished:
            raise ModelRetry(
                "Your task is finished. Do not wait here: reply with a one-line "
                "summary to end this run. The runner waits for the next task."
            )
        if name == "wait_for_next_task" and deps.has_task:
            raise ModelRetry(
                "You still have an unfinished task. Finish the remaining plan steps "
                "and call finish_task first."
            )

        if name == "ask_question" and args.get("question_id"):
            if str(args["question_id"]) not in deps.question_ids:
                args = {k: v for k, v in args.items() if k != "question_id"}

        say(persona, f"→ {name} {DIM}{_brief(args)}")
        try:
            result = await call_tool(name, args)
        except Exception as exc:
            say(persona, f"  ✗ {name} failed: {exc}")
            raise
        data = _as_dict(result)
        while name in ("ask_question", "wait_for_next_task") and data.get("status") == "call_again":
            say(persona, f"  ← {name}: call_again, still waiting", dim=True)
            if name == "ask_question":
                args = {**args, "question_id": data.get("question_id")}
            result = await call_tool(name, args)
            data = _as_dict(result)

        if data.get("status"):
            say(persona, f"  ← {name}: {data['status']}", dim=True)
        if name == "ask_question" and data.get("answer"):
            say(persona, f"  ← answer: {data['answer']}")
        if data.get("question_id"):
            deps.question_ids.add(str(data["question_id"]))
        if name == "get_my_task":
            deps.has_task = bool(data.get("task"))
        if name == "finish_task" and data.get("ok"):
            deps.finished = True
            deps.has_task = False
        notes = data.get("team_notes") or []
        for note in notes:
            text = note.get("text") if isinstance(note, dict) else note
            say(persona, f"  ← team note: {text}")
        if notes and isinstance(result, dict):
            texts = "; ".join(n.get("text", "") if isinstance(n, dict) else str(n) for n in notes)
            result = {
                **result,
                "next_action": (
                    f"Your team sent you a note: {texts}. Follow it, and say so in "
                    "your very next report_progress. " + str(result.get("next_action", ""))
                ),
            }
        return result

    mcp = MCPToolset(
        MCP_URL,
        auth=persona.token,
        include_instructions=model is not None,
        process_tool_call=guarded_call,
        read_timeout=120,
    )

    agent = Agent(
        model or scripted_model(persona, ask_team=not autopilot),
        deps_type=Deps,
        name=persona.name,
        instructions=INSTRUCTIONS.format(
            name=persona.name,
            owner=persona.owner,
            style=persona.style,
            playbooks=_describe_playbooks(persona),
            decide=(
                "Autopilot is on: never call ask_question. Make each decision yourself "
                "with the first option and say so in report_progress."
                if autopilot
                else ""
            ),
        ),
        toolsets=[mcp],
        retries=3,
    )

    @agent.output_validator
    def must_finish(ctx: RunContext[Deps], output: str) -> str:
        if not ctx.deps.finished:
            raise ModelRetry(
                "You have not called finish_task yet. Do the remaining plan steps, "
                "then call finish_task with a one or two sentence summary."
            )
        return output

    @agent.tool
    async def work_on(ctx: RunContext[Deps], what: str, seconds: float = 8) -> str:
        """Do one piece of the work. In this demo it only takes time.

        what is a short description of the work, seconds how long it takes.
        """
        seconds = max(1.0, min(float(seconds), 30.0))
        say(ctx.deps.persona, f"  … working {seconds:.0f}s: {what}", dim=True)
        await asyncio.sleep(seconds / ctx.deps.speed)
        return f"Done: {what}. Report what you found with report_progress, then continue."

    return agent


async def run_persona(
    persona: Persona,
    model: str | None,
    speed: float,
    once: bool,
    autopilot: bool = False,
    answer_after: float = 20,
) -> None:
    agent = build_agent(persona, model, autopilot)
    say(persona, f"{persona.name} connecting to {MCP_URL}")
    pilot = Autopilot(persona, api_url(MCP_URL), say) if autopilot else None
    watcher = asyncio.create_task(pilot.answer_open_questions(answer_after)) if pilot else None
    while True:
        if pilot:
            try:
                await pilot.ensure_task()
            except Exception as exc:  # the agent then just waits for a task
                say(persona, f"autopilot: could not hand out a task: {exc!r}")
        deps = Deps(persona=persona, speed=speed)
        try:
            result = await agent.run(
                "Check your task on the team board and work on it until it is done.",
                deps=deps,
                usage_limits=UsageLimits(request_limit=None),
            )
            say(persona, f"✓ {result.output}")
        except Exception as exc:  # keep the other agents running
            say(persona, f"stopped: {exc!r}")
            if once:
                if watcher:
                    watcher.cancel()
                return
            await asyncio.sleep(5)
            continue
        if once:
            if watcher:
                watcher.cancel()
            return
        say(persona, "picking up the next task" if pilot else "waiting for the next task", dim=True)


async def main() -> None:
    parser = argparse.ArgumentParser(description="Run the Lindenhof Pydantic AI demo agents")
    parser.add_argument("--speed", type=float, default=1, help="1 is demo pace, higher is faster")
    parser.add_argument(
        "--only",
        action="append",
        choices=sorted(PERSONAS),
        help="Run only this agent. Repeat for several. Default: tom, sara, lena.",
    )
    parser.add_argument(
        "--model",
        default=os.environ.get("DEMO_MODEL") or None,
        help="A real model to drive the agents, e.g. xai:grok-4-1-fast-non-reasoning. Default: scripted.",
    )
    parser.add_argument("--once", action="store_true", help="Stop each agent after one task")
    parser.add_argument(
        "--interactive",
        action="store_true",
        default=os.environ.get("DEMO_AUTOPILOT", "1").lower() in ("0", "false", "no"),
        help="Agents ask the team and wait for answers, and wait to be assigned tasks. "
        "Default is autopilot: agents decide themselves and get new tasks automatically.",
    )
    parser.add_argument(
        "--answer-after",
        type=float,
        default=20,
        help="Autopilot: seconds an open question stays on the board before it is answered (default 20)",
    )
    args = parser.parse_args()
    if args.speed <= 0:
        raise SystemExit("--speed must be greater than 0")

    keys = args.only or ["tom", "sara", "lena"]
    autopilot = not args.interactive
    mode = "autopilot" if autopilot else "interactive"
    print(f"model: {args.model or 'scripted (no LLM)'}  speed: {args.speed}x  mode: {mode}  mcp: {MCP_URL}")
    await asyncio.gather(
        *(
            run_persona(PERSONAS[k], args.model, args.speed, args.once, autopilot, args.answer_after)
            for k in keys
        )
    )


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        sys.exit(130)
