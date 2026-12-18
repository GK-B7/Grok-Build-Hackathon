"""Identify the calling agent from the bearer token on each tool call."""

import asyncio

from fastmcp.exceptions import ToolError
from fastmcp.server.context import Context
from fastmcp.server.dependencies import get_http_headers
from fastmcp.server.middleware import Middleware, MiddlewareContext

from app import db
from app.schemas import Agent

_MISSING_TOKEN = (
    "Missing agent token. Add 'Authorization: Bearer <token>' to your MCP config."
)
_UNKNOWN_TOKEN = "Unknown agent token. Check the token in your MCP config."


class AgentAuthMiddleware(Middleware):
    """Resolve the bearer token to an agent before the tool runs."""

    async def on_call_tool(
        self,
        context: MiddlewareContext,
        call_next,
    ):
        headers = get_http_headers(include={"authorization"})
        raw = headers.get("authorization", "")
        token = raw[7:].strip() if raw.lower().startswith("bearer ") else ""
        if not token:
            raise ToolError(_MISSING_TOKEN)

        agent = await asyncio.to_thread(db.agent_from_token, token)
        if agent is None:
            raise ToolError(_UNKNOWN_TOKEN)

        await asyncio.to_thread(db.touch_agent, agent.id)
        if context.fastmcp_context is None:
            raise ToolError(_MISSING_TOKEN)
        await context.fastmcp_context.set_state("agent", agent, serializable=False)
        return await call_next(context)


async def current_agent(ctx: Context) -> Agent:
    """Return the agent stored for this tool call."""
    agent = await ctx.get_state("agent")
    if not isinstance(agent, Agent):
        raise ToolError(_MISSING_TOKEN)
    return agent
