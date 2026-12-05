"""Per-request correlation context (request ID and client address)."""

from __future__ import annotations

import re
import uuid
from contextvars import ContextVar

_REQUEST_ID: ContextVar[str | None] = ContextVar("request_id", default=None)

# Accept caller-supplied IDs only when they are short and use a safe alphabet,
# so they can never inject content into logs or headers.
_SAFE_REQUEST_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{7,63}$")


def normalise_request_id(candidate: str | None) -> str:
    if candidate and _SAFE_REQUEST_ID.fullmatch(candidate):
        return candidate
    return str(uuid.uuid4())


def set_request_id(value: str) -> None:
    _REQUEST_ID.set(value)


def get_request_id() -> str:
    value = _REQUEST_ID.get()
    if value is None:
        value = str(uuid.uuid4())
        _REQUEST_ID.set(value)
    return value
