# Production image for apps/api (FastAPI /api/v1).
# Build from apps/api:  docker build -t smsw-api .
# All configuration comes from SMSW_* environment variables (see .env.example).

FROM python:3.13-slim AS build
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /srv
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY app ./app

FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PATH="/srv/.venv/bin:$PATH"
RUN useradd --system --uid 10001 --no-create-home smsw
WORKDIR /srv
COPY --from=build --chown=root:root /srv /srv
USER 10001
EXPOSE 8000
# Proxy headers are handled by the app itself (SMSW_TRUSTED_PROXY_COUNT), so
# uvicorn must not rewrite the client address; the server header is removed.
CMD ["uvicorn", "app.main:create_app", "--factory", "--host", "0.0.0.0", "--port", "8000", \
     "--no-proxy-headers", "--no-server-header", "--no-access-log"]
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health/live', timeout=2).status == 200 else 1)"]
