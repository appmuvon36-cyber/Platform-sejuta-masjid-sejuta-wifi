"""ISP registry read use-cases."""

from __future__ import annotations

import uuid

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.errors import NotFound
from app.modules.partner import repository
from app.modules.partner.schemas import PartnerDecisionResult, PartnerRegistryItem


async def review_queue(
    conn: AsyncConnection[Row], *, status: str | None, limit: int
) -> list[PartnerRegistryItem]:
    rows = await repository.list_applications(conn, status=status, limit=limit)
    return [PartnerRegistryItem.model_validate(row) for row in rows]


async def registry(
    conn: AsyncConnection[Row], *, query: str | None, limit: int
) -> list[PartnerRegistryItem]:
    rows = await repository.list_partners(conn, query=query, limit=limit)
    return [PartnerRegistryItem.model_validate(row) for row in rows]


async def partner_detail(
    conn: AsyncConnection[Row], partner_id: uuid.UUID
) -> PartnerRegistryItem:
    row = await repository.get_partner(conn, partner_id)
    if row is None:
        raise NotFound()
    return PartnerRegistryItem.model_validate(row)


async def decide_application(
    conn: AsyncConnection[Row],
    *,
    partner_id: uuid.UUID,
    actor_id: uuid.UUID,
    approve: bool,
    reason_code: str,
    reason: str | None,
) -> PartnerDecisionResult:
    from app.core.errors import Conflict

    partner = await repository.lock_partner_for_decision(conn, partner_id)
    if partner is None:
        raise NotFound()
    if partner["created_by"] == actor_id:
        raise Conflict("The application creator cannot approve or reject their own ISP application.", code="DUAL_CONTROL_REQUIRED")
    if partner["application_status"] != "under_review":
        raise Conflict(
            "Only applications under review can be approved or rejected.",
            code="INVALID_STATE_TRANSITION",
        )
    if approve:
        documents = await repository.document_review_summary(conn, partner_id)
        if documents["total"] == 0 or documents["unresolved"] != 0:
            raise Conflict(
                "All submitted partner documents must be reviewed and clean before approval.",
                code="PARTNER_DOCUMENTS_INCOMPLETE",
            )
    row = await repository.set_partner_decision(
        conn,
        partner_id=partner_id,
        status="approved" if approve else "rejected",
        actor_id=actor_id,
        reason_code=reason_code,
        reason=reason,
        partner_code=f"ISP-{partner_id.hex[:12].upper()}" if approve else None,
    )
    return PartnerDecisionResult.model_validate(row)
