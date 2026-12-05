"""Parameterized PostgreSQL queries for the ISP partner registry."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from psycopg import AsyncConnection

from app.core.database import Row


async def list_applications(
    conn: AsyncConnection[Row], *, status: str | None, limit: int
) -> list[dict[str, Any]]:
    cursor = await conn.execute(
        """
        select p.id, p.organization_id, o.display_name as organization_name,
               p.application_status, p.operational_status, p.partner_code,
               p.license_reference, p.primary_contact, p.support_contact, p.risk_tier,
               p.submitted_at, p.approval_at, p.created_at, p.updated_at
          from partner.isp_partners p
          join app.organizations o on o.id = p.organization_id
         where (
           (%(status)s::text is null and p.application_status in
             ('submitted', 'under_review', 'changes_required'))
           or p.application_status = %(status)s
         )
         order by p.submitted_at desc nulls last, p.created_at desc, p.id
         limit %(limit)s
        """,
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
        """
        select p.id, p.organization_id, o.display_name as organization_name,
               p.application_status, p.operational_status, p.partner_code,
               p.license_reference, p.primary_contact, p.support_contact, p.risk_tier,
               p.submitted_at, p.approval_at, p.created_at, p.updated_at
          from partner.isp_partners p
          join app.organizations o on o.id = p.organization_id
         where p.application_status in ('approved', 'suspended', 'terminated')
           and (%(pattern)s::text is null or p.partner_code ilike %(pattern)s
                or o.display_name ilike %(pattern)s)
         order by o.display_name, p.id
         limit %(limit)s
        """,
        {"pattern": pattern, "limit": limit},
    )
    return list(await cursor.fetchall())


async def get_partner(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select p.id, p.organization_id, o.display_name as organization_name,
               p.application_status, p.operational_status, p.partner_code,
               p.license_reference, p.primary_contact, p.support_contact, p.risk_tier,
               p.submitted_at, p.approval_at, p.created_at, p.updated_at
          from partner.isp_partners p
          join app.organizations o on o.id = p.organization_id
         where p.id = %s
        """,
        (partner_id,),
    )
    return await cursor.fetchone()


async def lock_partner_for_decision(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any] | None:
    cursor = await conn.execute(
        """
        select id, organization_id, application_status, operational_status, created_by
          from partner.isp_partners
         where id = %s
         for update
        """,
        (partner_id,),
    )
    return await cursor.fetchone()


async def document_review_summary(
    conn: AsyncConnection[Row], partner_id: UUID
) -> dict[str, Any]:
    cursor = await conn.execute(
        """
        select count(*)::integer as total,
               count(*) filter (
                 where review_status = 'approved' and scan_status = 'clean'
               )::integer as approved,
               count(*) filter (
                 where review_status <> 'approved' or scan_status <> 'clean'
               )::integer as unresolved
          from partner.isp_partner_documents
         where isp_partner_id = %s
        """,
        (partner_id,),
    )
    row = await cursor.fetchone()
    return dict(row)


async def set_partner_decision(
    conn: AsyncConnection[Row],
    *,
    partner_id: UUID,
    status: str,
    actor_id: UUID,
    reason_code: str,
    reason: str | None,
    partner_code: str | None,
) -> dict[str, Any]:
    await conn.execute(
        "select set_config('app.reason_code', %s, true)",
        (reason_code,),
    )
    cursor = await conn.execute(
        """
        update partner.isp_partners
           set application_status = %s,
               status_reason_code = %s,
               review_note = %s,
               partner_code = coalesce(partner_code, %s),
               updated_by = %s,
               updated_at = now(),
               version = version + 1
         where id = %s
         returning id, application_status, operational_status, approval_at, updated_at
        """,
        (status, reason_code, reason, partner_code, actor_id, partner_id),
    )
    return await cursor.fetchone()
