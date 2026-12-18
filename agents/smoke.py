"""Connect to the local agent server and call two tools.

Run the API first. MCP_URL defaults to http://localhost:8000/mcp.
ask_question waits up to 25 seconds for an answer.
"""

import asyncio
import json
import os

from fastmcp import Client

MCP_URL = os.environ.get("MCP_URL", "http://localhost:8000/mcp")


def _dump(result) -> str:
    payload = result.structured_content
    if payload is None:
        payload = [block.model_dump(mode="json") for block in result.content]
    return json.dumps(payload, indent=2)


async def main() -> None:
    async with Client(MCP_URL) as client:
        tools = await client.list_tools()
        names = [tool.name for tool in tools]
        print("tools:")
        for name in names:
            print(f"  {name}")
        if len(names) != 6:
            raise SystemExit(f"expected 6 tools, got {len(names)}: {names}")

        my_task = await client.call_tool("get_my_task", {}, timeout=30)
        print("get_my_task:")
        print(_dump(my_task))

        asked = await client.call_tool(
            "ask_question",
            {
                "question": (
                    "Repair requests: write a reply draft, "
                    "or only forward them to the caretaker?"
                ),
                "options": [
                    "Write a reply draft",
                    "Only forward to the caretaker",
                ],
            },
            timeout=40,
        )
        print("ask_question:")
        print(_dump(asked))


if __name__ == "__main__":
    asyncio.run(main())
