"""Standard success envelope (API_CONTRACTS §1.3)."""

from __future__ import annotations

from datetime import UTC, datetime

from pydantic import BaseModel, ConfigDict

from app.core.request_context import get_request_id


class Pagination(BaseModel):
    model_config = ConfigDict(frozen=True)

    limit: int
    next_cursor: str | None


class Meta(BaseModel):
    model_config = ConfigDict(frozen=True)

    request_id: str
    timestamp: datetime
    pagination: Pagination | None = None


class Envelope[T](BaseModel):
    data: T
    meta: Meta


def envelope[T](data: T, pagination: Pagination | None = None) -> Envelope[T]:
    return Envelope[T](
        data=data,
        meta=Meta(
            request_id=get_request_id(),
            timestamp=datetime.now(UTC).replace(microsecond=0),
            pagination=pagination,
        ),
    )
