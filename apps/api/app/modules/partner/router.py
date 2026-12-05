"""ISP registry read endpoints (API_CONTRACTS §6)."""

from __future__ import annotations

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query

from app.core.envelope import Envelope, envelope
from app.core.services import Services
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ActorDep, ServicesDep, require_permission
from app.modules.partner import service
from app.modules.partner.schemas import PartnerRegistryItem

router = APIRouter(prefix="/admin/isp", tags=["isp-registry"])

ApplicationReviewer = Annotated[
    Actor, Depends(require_permission("isp_partner.review"))
]
PartnerReader = Annotated[Actor, Depends(require_permission("isp_partner.read"))]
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
