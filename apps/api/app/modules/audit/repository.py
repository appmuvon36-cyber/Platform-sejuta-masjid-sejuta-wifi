"""Append-only audit trail (DATABASE_SCHEMA_v1.1 §18.1).

The application role can only INSERT and SELECT; UPDATE/DELETE/TRUNCATE are
rejected by database triggers and grants. Metadata must already be redacted.
"""

from __future__ import annotations

import json
import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Literal

from psycopg import AsyncConnection

from app.core.database import Row

Outcome = Literal["success", "denied", "failure"]


@dataclass(frozen=True, slots=True)
class AuditEntry:
    action: str
    resource_type: str
    outcome: Outcome
    request_id: str
    actor_profile_id: uuid.UUID | None = None
    actor_organization_id: uuid.UUID | None = None
    resource_id: uuid.UUID | None = None
    reason_code: str | None = None
    ip_hash: str | None = None
    user_agent_summary: str | None = None
    metadata: dict[str, Any] | None = None


async def insert_event(conn: AsyncConnection[Row], entry: AuditEntry) -> None:
    await conn.execute(
        "insert into audit.audit_events"
        " (actor_profile_id, actor_organization_id, action, resource_type, resource_id,"
        "  outcome, reason_code, request_id, ip_risk_metadata, user_agent_summary,"
        "  metadata_redacted)"
        " values (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s::jsonb)",
        (
            entry.actor_profile_id,
            entry.actor_organization_id,
            entry.action,
            entry.resource_type,
            entry.resource_id,
            entry.outcome,
            entry.reason_code,
            entry.request_id,
            json.dumps({"ip_hash": entry.ip_hash} if entry.ip_hash else {}),
            entry.user_agent_summary,
            json.dumps(entry.metadata or {}),
        ),
    )


@dataclass(frozen=True, slots=True)
class AuditFilter:
    action: str | None
    resource_type: str | None
    resource_id: uuid.UUID | None
    actor_profile_id: uuid.UUID | None
    outcome: Outcome | None
    occurred_from: datetime | None
    occurred_to: datetime | None
    after: tuple[datetime, uuid.UUID] | None
    limit: int


async def search_events(conn: AsyncConnection[Row], f: AuditFilter) -> list[Row]:
    # Optional filters use "param is null or column = param" so the SQL text is
    # constant; ordering is fixed (newest first) and paging is keyset based.
    cursor = await conn.execute(
        "select id, occurred_at, actor_profile_id, actor_organization_id, action,"
        "       resource_type, resource_id, outcome, reason_code, request_id,"
        "       user_agent_summary, metadata_redacted"
        "  from audit.audit_events"
        " where (%(action)s::text is null or action = %(action)s::text)"
        "   and (%(resource_type)s::text is null or resource_type = %(resource_type)s::text)"
        "   and (%(resource_id)s::uuid is null or resource_id = %(resource_id)s::uuid)"
        "   and (%(actor)s::uuid is null or actor_profile_id = %(actor)s::uuid)"
        "   and (%(outcome)s::text is null or outcome = %(outcome)s::text)"
        "   and (%(from)s::timestamptz is null or occurred_at >= %(from)s::timestamptz)"
        "   and (%(to)s::timestamptz is null or occurred_at < %(to)s::timestamptz)"
        "   and (%(after_at)s::timestamptz is null"
        "        or (occurred_at, id) < (%(after_at)s::timestamptz, %(after_id)s::uuid))"
        " order by occurred_at desc, id desc"
        " limit %(limit)s",
        {
            "action": f.action,
            "resource_type": f.resource_type,
            "resource_id": f.resource_id,
            "actor": f.actor_profile_id,
            "outcome": f.outcome,
            "from": f.occurred_from,
            "to": f.occurred_to,
            "after_at": f.after[0] if f.after else None,
            "after_id": f.after[1] if f.after else None,
            "limit": f.limit + 1,
        },
    )
    return list(await cursor.fetchall())


async def get_event(conn: AsyncConnection[Row], event_id: uuid.UUID) -> Row | None:
    cursor = await conn.execute(
        "select id, occurred_at, actor_profile_id, actor_organization_id, action,"
        "       resource_type, resource_id, outcome, reason_code, request_id,"
        "       user_agent_summary, metadata_redacted"
        "  from audit.audit_events where id = %s",
        (event_id,),
    )
    return await cursor.fetchone()
