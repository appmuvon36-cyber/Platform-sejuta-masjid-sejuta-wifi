"""Own in-app notifications (API_CONTRACTS §11). Rows are written by workflow
triggers; the API only lists them and records when they are read."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status
from pydantic import BaseModel

from app.core.envelope import Envelope, Pagination, envelope
from app.core.errors import NotFound
from app.core.pagination import as_datetime, as_uuid, decode_cursor, next_cursor
from app.modules.identity.dependencies import ActorDep, ServicesDep

router = APIRouter(prefix="/notifications", tags=["notifications"])

Category = Literal["sponsorship", "advertising", "finance", "support", "account", "system"]


class NotificationView(BaseModel):
    id: uuid.UUID
    category: Category
    title: str
    body: str
    link_path: str | None
    read_at: datetime | None
    created_at: datetime


class NotificationSummary(BaseModel):
    unread: int


@router.get("")
async def list_notifications(
    services: ServicesDep,
    actor: ActorDep,
    unread_only: bool = False,
    category: Category | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[NotificationView]]:
    after = decode_cursor(cursor, (as_datetime, as_uuid)) if cursor else None
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(
            "select id, category, title, body, link_path, read_at, created_at"
            "  from app.notifications"
            " where profile_id = %(actor)s"
            "   and (not %(unread)s or read_at is null)"
            "   and (%(category)s::text is null or category = %(category)s::text)"
            "   and (%(after_at)s::timestamptz is null"
            "        or (created_at, id) < (%(after_at)s::timestamptz, %(after_id)s::uuid))"
            " order by created_at desc, id desc limit %(limit)s",
            {
                "actor": actor.profile_id,
                "unread": unread_only,
                "category": category,
                "after_at": after[0] if after else None,
                "after_id": after[1] if after else None,
                "limit": limit + 1,
            },
        )
        rows = await result.fetchall()
    return envelope(
        [NotificationView.model_validate(r) for r in rows[:limit]],
        Pagination(limit=limit, next_cursor=next_cursor(rows, limit, ("created_at", "id"))),
    )


@router.get("/summary")
async def notification_summary(
    services: ServicesDep, actor: ActorDep
) -> Envelope[NotificationSummary]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(
            "select count(*) as unread from app.notifications"
            " where profile_id = %s and read_at is null",
            (actor.profile_id,),
        )
        row = await result.fetchone()
    return envelope(NotificationSummary(unread=int(row["unread"]) if row else 0))


@router.post("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
async def mark_read(notification_id: uuid.UUID, services: ServicesDep, actor: ActorDep) -> Response:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(
            "update app.notifications set read_at = now()"
            " where id = %s and profile_id = %s and read_at is null returning id",
            (notification_id, actor.profile_id),
        )
        updated = await result.fetchone()
        if updated is None:
            exists = await conn.execute(
                "select 1 from app.notifications where id = %s and profile_id = %s",
                (notification_id, actor.profile_id),
            )
            if await exists.fetchone() is None:
                raise NotFound()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
async def mark_all_read(services: ServicesDep, actor: ActorDep) -> Response:
    async with services.db.transaction(actor.token.claims) as conn:
        await conn.execute(
            "update app.notifications set read_at = now()"
            " where profile_id = %s and read_at is null",
            (actor.profile_id,),
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
