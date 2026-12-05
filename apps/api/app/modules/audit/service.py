"""Audit helpers for privileged mutations performed by API services.

The event is written in the caller's transaction so it commits or rolls back
together with the change it describes (AGENTS.md §4.7).
"""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import Request
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.request_context import get_request_id
from app.core.services import Services, user_agent_summary
from app.modules.audit.repository import AuditEntry, insert_event
from app.modules.identity.actor import Actor


async def record_success(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    *,
    action: str,
    resource_type: str,
    resource_id: uuid.UUID | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    await insert_event(
        conn,
        AuditEntry(
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            outcome="success",
            request_id=get_request_id(),
            actor_profile_id=actor.profile_id,
            ip_hash=services.ip_hash(request),
            user_agent_summary=user_agent_summary(request),
            metadata=metadata,
        ),
    )
