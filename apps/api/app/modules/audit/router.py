"""Read-only audit search (API_CONTRACTS §10). There is no mutation route."""

from __future__ import annotations

import base64
import binascii
import json
import uuid
from datetime import datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel

from app.core.envelope import Envelope, Pagination, envelope
from app.core.errors import NotFound, ValidationFailed
from app.core.rate_limit import AUDIT_SEARCH_PER_ACTOR
from app.core.request_context import get_request_id
from app.core.services import user_agent_summary
from app.modules.audit.repository import (
    AuditEntry,
    AuditFilter,
    Outcome,
    get_event,
    insert_event,
    search_events,
)
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ServicesDep, require_permission

router = APIRouter(prefix="/admin/audit-events", tags=["audit"])

AuditReader = Annotated[Actor, Depends(require_permission("audit_event.read"))]
_IDENTIFIER_PATTERN = r"^[a-z][a-z0-9_.]{1,79}$"


class AuditEventView(BaseModel):
    id: uuid.UUID
    occurred_at: datetime
    actor_profile_id: uuid.UUID | None
    actor_organization_id: uuid.UUID | None
    action: str
    resource_type: str
    resource_id: uuid.UUID | None
    outcome: str
    reason_code: str | None
    request_id: str | None
    user_agent_summary: str | None
    metadata_redacted: dict[str, Any]


def _encode_cursor(occurred_at: datetime, event_id: uuid.UUID) -> str:
    raw = json.dumps({"t": occurred_at.isoformat(), "i": str(event_id)}).encode()
    return base64.urlsafe_b64encode(raw).decode().rstrip("=")


def _decode_cursor(cursor: str) -> tuple[datetime, uuid.UUID]:
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode()))
        return datetime.fromisoformat(data["t"]), uuid.UUID(data["i"])
    except (binascii.Error, ValueError, KeyError, TypeError) as exc:
        raise ValidationFailed(details=[{"field": "cursor", "reason": "INVALID_FORMAT"}]) from exc


def _view(row: dict[str, Any]) -> AuditEventView:
    return AuditEventView(**{name: row[name] for name in AuditEventView.model_fields})


@router.get("")
async def search(
    request: Request,
    services: ServicesDep,
    actor: AuditReader,
    action: Annotated[str | None, Query(pattern=_IDENTIFIER_PATTERN)] = None,
    resource_type: Annotated[str | None, Query(pattern=_IDENTIFIER_PATTERN)] = None,
    resource_id: uuid.UUID | None = None,
    actor_profile_id: uuid.UUID | None = None,
    outcome: Outcome | None = None,
    occurred_from: datetime | None = None,
    occurred_to: datetime | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[AuditEventView]]:
    await services.limiter.hit(AUDIT_SEARCH_PER_ACTOR, str(actor.profile_id))
    query = AuditFilter(
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        actor_profile_id=actor_profile_id,
        outcome=outcome,
        occurred_from=occurred_from,
        occurred_to=occurred_to,
        after=_decode_cursor(cursor) if cursor else None,
        limit=limit,
    )
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await search_events(conn, query)
        # Reading the audit trail is itself an audited, privileged access.
        await insert_event(
            conn,
            AuditEntry(
                action="audit_event.search",
                resource_type="audit_event",
                outcome="success",
                request_id=get_request_id(),
                actor_profile_id=actor.profile_id,
                ip_hash=services.ip_hash(request),
                user_agent_summary=user_agent_summary(request),
                metadata={"filters": sorted(k for k, v in request.query_params.items() if v)},
            ),
        )
    page = rows[:limit]
    next_cursor = (
        _encode_cursor(page[-1]["occurred_at"], page[-1]["id"]) if len(rows) > limit else None
    )
    return envelope([_view(r) for r in page], Pagination(limit=limit, next_cursor=next_cursor))


@router.get("/{event_id}")
async def detail(
    event_id: uuid.UUID, request: Request, services: ServicesDep, actor: AuditReader
) -> Envelope[AuditEventView]:
    async with services.db.transaction(actor.token.claims) as conn:
        row = await get_event(conn, event_id)
        if row is None:
            raise NotFound()
        await insert_event(
            conn,
            AuditEntry(
                action="audit_event.read",
                resource_type="audit_event",
                resource_id=event_id,
                outcome="success",
                request_id=get_request_id(),
                actor_profile_id=actor.profile_id,
                ip_hash=services.ip_hash(request),
                user_agent_summary=user_agent_summary(request),
            ),
        )
    return envelope(_view(row))
