"""Agent tools live in tools.py.

This directory must not be imported as `mcp`. That name is the MCP SDK.
app.main loads tools.py by file path.
"""

raise ImportError(
    "backend/mcp is the agent tools folder, not the MCP SDK. "
    "The server loads backend/mcp/tools.py by path."
)
