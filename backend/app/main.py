"""FastAPI app: REST routes plus the agent server mounted at /mcp."""

import importlib.util
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import router

# Loaded by path so this folder does not shadow the `mcp` SDK package.
_tools_path = Path(__file__).resolve().parent.parent / "mcp" / "tools.py"
_spec = importlib.util.spec_from_file_location("agent_tools", _tools_path)
if _spec is None or _spec.loader is None:
    raise RuntimeError(f"Cannot load agent tools from {_tools_path}")
_agent_tools = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_agent_tools)

mcp_app = _agent_tools.mcp.http_app(path="/")
app = FastAPI(title="Beyond the Terminal", lifespan=mcp_app.lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
app.mount("/mcp", mcp_app)
