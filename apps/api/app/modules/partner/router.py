"""ISP registry and application decision endpoints (API_CONTRACTS §6)."""

from __future__ import annotations

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query

from app.core.envelope import Envelope, envelope
from app.core.idempotency import IdempotencyKey, run_idempotent
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ServicesDep, require_permission, require_recent_mfa
from app.modules.partner import service
from app.modules.partner.schemas import (
    PartnerDecision,
    PartnerDecisionResult,
    PartnerRejection,
    PartnerRegistryItem,
)

router = APIRouter(prefix="/admin/isp", tags=["isp-registry"])

ApplicationReviewer = Annotated[
    Actor, Depends(require_permission("isp_partner.review"))
]
PartnerApprover = Annotated[
    Actor, Depends(require_permission("isp_partner.approve"))
]
PartnerReader = Annotated[
    Actor, Depends(require_permission("isp_partner.read"))
]
ApplicationFilter = Literal[
    "submitted", "under_review", "changes_required", "approved", "rejected",
    "suspended", "terminated",
]


@router.get("/applications")
async def list_isp_applications(
    services: ServicesDep,
    actor: ApplicationReviewer,
    status_filter: Annotated[ApplicationFilter | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Envelope[list[PartnerRegistryItem]]:
    async with services.db.transaction(actor.token.claims) as conn:
        items = await service.review_queue(conn, status=status_filter, limit=limit)
    return envelope(items)


@router.get("/partners")
async def list_isp_partners(
    services: ServicesDep,
    actor: PartnerReader,
    q: Annotated[str | None, Query(min_length=2, max_length=100)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Envelope[list[PartnerRegistryItem]]:
    async with services.db.transaction(actor.token.claims) as conn:
        items = await service.registry(conn, query=q, limit=limit)
    return envelope(items)


@router.get("/partners/{partner_id}")
async def get_isp_partner(
    partner_id: uuid.UUID, services: ServicesDep, actor: PartnerReader
) -> Envelope[PartnerRegistryItem]:
    async with services.db.transaction(actor.token.claims) as conn:
        item = await service.partner_detail(conn, partner_id)
    return envelope(item)


@router.post("/applications/{application_id}/approve")
async def approve_isp_application(
    application_id: uuid.UUID,
    body: PartnerDecision,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: PartnerApprover,
) -> Envelope[PartnerDecisionResult]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/admin/isp/applications/{application_id}/approve",
            key=idempotency_key,
            body=body,
            model=PartnerDecisionResult,
            command=lambda: service.decide_application(
                conn,
                partner_id=application_id,
                actor_id=actor.profile_id,
                approve=True,
                reason_code="APPROVED",
                reason=body.reason,
            ),
        )
    return envelope(result)


@router.post("/applications/{application_id}/reject")
async def reject_isp_application(
    application_id: uuid.UUID,
    body: PartnerRejection,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: PartnerApprover,
) -> Envelope[PartnerDecisionResult]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/admin/isp/applications/{application_id}/reject",
            key=idempotency_key,
            body=body,
            model=PartnerDecisionResult,
            command=lambda: service.decide_application(
                conn,
                partner_id=application_id,
                actor_id=actor.profile_id,
                approve=False,
                reason_code=body.reason_code,
                reason=body.reason,
            ),
        )
    return envelope(result)
