"""Mosque portal endpoints (API_CONTRACTS §4)."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Request, Response, status

from app.core.envelope import Envelope, envelope
from app.modules.identity.dependencies import ActorDep, ServicesDep
from app.modules.mosque import service
from app.modules.mosque.schemas import (
    BoardMemberInput,
    BoardMemberUpdate,
    BoardMemberView,
    CampaignCreateRequest,
    CampaignDetailView,
    CampaignUpdateRequest,
    EligibilityAreasRequest,
    MosqueCampaignView,
    MosqueMembershipView,
    MosqueProfile,
    MosqueRegistrationRequest,
    MosqueUpdateRequest,
)

router = APIRouter(tags=["mosque"])


@router.post("/mosque/registrations", status_code=status.HTTP_201_CREATED)
async def register_mosque(
    body: MosqueRegistrationRequest, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[MosqueProfile]:
    """Self-registration: creates a pending organization and a draft mosque profile."""
    return envelope(await service.register(services, request, actor, body))


@router.get("/mosque/me")
async def my_mosques(
    services: ServicesDep, actor: ActorDep
) -> Envelope[list[MosqueMembershipView]]:
    return envelope(await service.my_mosques(services, actor))


@router.get("/mosques/{mosque_id}")
async def get_mosque(
    mosque_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[MosqueProfile]:
    return envelope(await service.get_profile(services, actor, mosque_id))


@router.patch("/mosques/{mosque_id}")
async def update_mosque(
    mosque_id: uuid.UUID,
    body: MosqueUpdateRequest,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[MosqueProfile]:
    return envelope(await service.update_profile(services, request, actor, mosque_id, body))


@router.post("/mosques/{mosque_id}/submit-verification")
async def submit_verification(
    mosque_id: uuid.UUID, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[MosqueProfile]:
    return envelope(await service.submit_for_verification(services, request, actor, mosque_id))


@router.get("/mosques/{mosque_id}/board-members")
async def list_board(
    mosque_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[list[BoardMemberView]]:
    return envelope(await service.list_board(services, actor, mosque_id))


@router.post("/mosques/{mosque_id}/board-members", status_code=status.HTTP_201_CREATED)
async def add_board_member(
    mosque_id: uuid.UUID,
    body: BoardMemberInput,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[BoardMemberView]:
    return envelope(await service.add_board_member(services, request, actor, mosque_id, body))


@router.patch("/mosques/{mosque_id}/board-members/{member_id}")
async def update_board_member(
    mosque_id: uuid.UUID,
    member_id: uuid.UUID,
    body: BoardMemberUpdate,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[BoardMemberView]:
    return envelope(
        await service.update_board_member(services, request, actor, mosque_id, member_id, body)
    )


@router.delete(
    "/mosques/{mosque_id}/board-members/{member_id}", status_code=status.HTTP_204_NO_CONTENT
)
async def remove_board_member(
    mosque_id: uuid.UUID,
    member_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Response:
    await service.remove_board_member(services, request, actor, mosque_id, member_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/mosques/{mosque_id}/campaigns")
async def list_campaigns(
    mosque_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[list[MosqueCampaignView]]:
    return envelope(await service.list_campaigns(services, actor, mosque_id))


@router.post("/mosques/{mosque_id}/campaigns", status_code=status.HTTP_201_CREATED)
async def request_campaign(
    mosque_id: uuid.UUID,
    body: CampaignCreateRequest,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[CampaignDetailView]:
    """Creates a draft campaign request (target fixed by platform default, 25)."""
    return envelope(await service.create_campaign(services, request, actor, mosque_id, body))


@router.get("/campaigns/{campaign_id}")
async def get_campaign(
    campaign_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[CampaignDetailView]:
    return envelope(await service.get_campaign(services, actor, campaign_id))


@router.patch("/campaigns/{campaign_id}")
async def update_campaign(
    campaign_id: uuid.UUID,
    body: CampaignUpdateRequest,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[CampaignDetailView]:
    return envelope(await service.update_campaign(services, request, actor, campaign_id, body))


@router.put("/campaigns/{campaign_id}/eligibility-areas")
async def replace_eligibility(
    campaign_id: uuid.UUID,
    body: EligibilityAreasRequest,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[CampaignDetailView]:
    return envelope(
        await service.replace_eligibility(services, request, actor, campaign_id, body.areas)
    )


@router.post("/campaigns/{campaign_id}/submit-review")
async def submit_review(
    campaign_id: uuid.UUID, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[CampaignDetailView]:
    return envelope(
        await service.transition(
            services,
            request,
            actor,
            campaign_id,
            to_status="under_review",
            from_statuses=["draft", "changes_required"],
            action="campaign.submit_review",
        )
    )


@router.post("/campaigns/{campaign_id}/cancel")
async def cancel_campaign(
    campaign_id: uuid.UUID, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[CampaignDetailView]:
    """Mosque-side cancel of a request that has not been reviewed yet."""
    return envelope(
        await service.transition(
            services,
            request,
            actor,
            campaign_id,
            to_status="cancelled",
            from_statuses=["draft", "changes_required"],
            action="campaign.cancel",
        )
    )
