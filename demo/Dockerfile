# One Pydantic AI demo agent per container. It only talks to the MCP server over HTTP.
#   docker run --rm -it -e MCP_URL=http://host.docker.internal:8000/mcp btt-demo-agent --only tom
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    MCP_URL=http://api:8000/mcp

WORKDIR /app/demo
COPY demo/pyproject.toml demo/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY demo/*.py ./

ENTRYPOINT ["python", "run_agents.py"]
CMD ["--only", "tom"]
