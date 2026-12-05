"""Small helpers for single-row query results."""

from __future__ import annotations

from app.core.errors import NotFound


def found[T](row: T | None) -> T:
    """Return the row or raise the standard 404 (absent or concealed by RLS)."""
    if row is None:
        raise NotFound()
    return row
