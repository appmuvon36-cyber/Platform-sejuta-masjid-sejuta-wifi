"""Structured JSON logging with request correlation and no secrets or PII.

Only whitelisted ``extra`` fields are emitted, so a careless ``extra={...}``
cannot leak tokens, emails or payloads into logs.
"""

from __future__ import annotations

import json
import logging
import sys
from datetime import UTC, datetime

from app.core.config import Settings
from app.core.request_context import _REQUEST_ID

_ALLOWED_EXTRA = frozenset({"error_type", "status", "error_code", "route", "method"})


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "ts": datetime.fromtimestamp(record.created, UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "request_id": _REQUEST_ID.get(),
        }
        for key in _ALLOWED_EXTRA:
            if key in record.__dict__:
                payload[key] = record.__dict__[key]
        if record.exc_info and record.exc_info[0] is not None:
            payload["exception"] = record.exc_info[0].__name__
        return json.dumps(payload, default=str)


def configure_logging(settings: Settings) -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(logging.INFO if settings.is_production_like else logging.DEBUG)
    # Uvicorn installs its own stderr handlers, which Railway reports as errors;
    # route its lifecycle messages through the JSON stdout handler instead.
    for name in ("uvicorn", "uvicorn.error"):
        server_logger = logging.getLogger(name)
        server_logger.handlers = []
        server_logger.propagate = True
    # Access logs include full URLs; keep them but never query strings with secrets
    # (none are accepted by design: API_CONTRACTS §1.2).
    logging.getLogger("httpx").setLevel(logging.WARNING)
