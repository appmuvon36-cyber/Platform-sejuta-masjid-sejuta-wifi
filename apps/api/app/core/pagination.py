"""Opaque keyset cursors (API_CONTRACTS §1.2: ``limit``, ``cursor``, ``next_cursor``).

A cursor is base64url(JSON list) of the sort key values of the last row on a
page. Values are typed on decode, so a tampered cursor can only produce a
validation error, never SQL. Page sizes default to 25 and are capped at 100.
"""

from __future__ import annotations

import base64
import binascii
import json
import uuid
from collections.abc import Callable, Sequence
from datetime import datetime
from typing import Any

from app.core.errors import ValidationFailed

DEFAULT_LIMIT = 25
MAX_LIMIT = 100

Decoder = Callable[[Any], Any]


def _encode_value(value: Any) -> Any:
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, uuid.UUID):
        return str(value)
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    raise TypeError(f"unsupported cursor value: {type(value).__name__}")


def encode_cursor(values: Sequence[Any]) -> str:
    raw = json.dumps([_encode_value(v) for v in values], separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def decode_cursor(cursor: str, decoders: Sequence[Decoder]) -> list[Any]:
    """Decode and type-check a cursor; ``decoders`` convert each JSON value."""
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode()))
        if not isinstance(data, list) or len(data) != len(decoders):
            raise ValueError("cursor shape")
        return [decode(value) for decode, value in zip(decoders, data, strict=True)]
    except (ValueError, TypeError, binascii.Error) as exc:
        raise ValidationFailed(details=[{"field": "cursor", "reason": "INVALID_FORMAT"}]) from exc


def as_datetime(value: Any) -> datetime:
    if not isinstance(value, str):
        raise TypeError("expected an ISO timestamp")
    return datetime.fromisoformat(value)


def as_uuid(value: Any) -> uuid.UUID:
    if not isinstance(value, str):
        raise TypeError("expected a UUID")
    return uuid.UUID(value)


def as_int(value: Any) -> int:
    if not isinstance(value, int) or isinstance(value, bool):
        raise TypeError("expected an integer")
    return value


def as_text(value: Any) -> str:
    if not isinstance(value, str) or len(value) > 300:
        raise TypeError("expected text")
    return value


def next_cursor(rows: Sequence[dict[str, Any]], limit: int, keys: Sequence[str]) -> str | None:
    """Rows were fetched with ``limit + 1``; return the cursor when more remain."""
    if len(rows) <= limit:
        return None
    last = rows[limit - 1]
    return encode_cursor([last[key] for key in keys])
