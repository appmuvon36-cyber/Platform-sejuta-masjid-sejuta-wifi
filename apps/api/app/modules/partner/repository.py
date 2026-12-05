"""Parameterized PostgreSQL queries for the ISP partner registry."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.database import Row


_COLUMNS = (
    "p.id, p.organization_id, o.display_name as organization_name, "
    "p.application_status, p.operational_status, p.partner_code, "
    "p.license_reference, p.primary_contact, p.support_contact, p.risk_tier, "
    "p.submitted_at, p.approval_at, p.created_at, p.updated_at"
)


async def list_applications(
    conn: AsyncConnection[Row], *, status: str | None, limit: int
) -> list[dict[str, Any]]:
    cursor = await conn.execute(
        "select " + _COLUMNS + " from partner.isp_partners p "
        "join app.organizations o on o.id = p.organization_id "
        "where ("
        "  (%(status)s::text is null and p.application_status in "
        "    ('submitted', 'under_review', 'changes_required')) "
        "  or p.application_status = %(status)s"
        ") order by p.submitted_at desc nulls last, p.created_at desc, p.id "
        "limit %(limit)s",
        {"status": status, "limit": limit},
    )
    return list(await cursor.fetchall())


async def list_partners(
    conn: AsyncConnection[Row], *, query: str | None, limit: int
) -> list[dict[str, Any]]:
    pattern = None
    if query:
        escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{escaped}%"
    cursor = await conn.execute(
        "select " + _COLUMNS + " from partner.isp_partners p "
        "join app.organizations o on o.id = p.organization_id "
        "where p.application_status in ('approved', 'suspended', 'terminated') "
        "and (%(pattern)s::text is null or p.partner_code ilike %(pattern)s "
        "or o.display_name ilike %(pattern)s) "
        "order by o.display_name, p.id limit %(limit)s",
        {"pattern": pattern, "limit": limit},
    )
    return list(await cursor.fetchall())


async def get_partner(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        "select " + _COLUMNS + " from partner.isp_partners p "
        "join app.organizations o on o.id = p.organization_id "
        "where p.id = %s",
        (partner_id,),
    )
    return await cursor.fetchone()
