"""Advertising endpoints (API_CONTRACTS §9.2).

* ``/public/advertisements``: eligible published ads for a placement and the
  impression/click beacon (deduplicated, bot-flagged, never personal data).
* ``/admin/advertisements``: campaign lifecycle for platform advertising roles.
* ``/admin/advertising``: advertisers and placement inventory.
"""

from __future__ import annotations

import hashlib
import hmac
import re
import time
import uuid
from decimal import ROUND_HALF_UP, Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, envelope
from app.core.errors import ValidationFailed
from app.core.rate_limit import AD_EVENT_PER_IP
from app.core.services import Services
from app.modules.advertising import repository as repo
from app.modules.advertising.schemas import (
    AdCampaignCreate,
    AdCampaignDetail,
    AdCampaignMetrics,
    AdCampaignStatus,
    AdCampaignUpdate,
    AdCampaignView,
    AdEventInput,
    AdEventResult,
    AdPlacementLinkInput,
    AdPlacementLinkView,
    AdvertiserInput,
    AdvertiserVerification,
    AdvertiserView,
    CreativeInput,
    CreativeView,
    PlacementCreate,
    PlacementKey,
    PlacementUpdate,
    PlacementView,
    PublicAdView,
    ReviewDecision,
    VerificationStatus,
)
from app.modules.audit.service import record_success
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ServicesDep, require_permission, require_recent_mfa

public_router = APIRouter(prefix="/public/advertisements", tags=["advertising"])
campaign_router = APIRouter(prefix="/admin/advertisements", tags=["advertising"])
inventory_router = APIRouter(prefix="/admin/advertising", tags=["advertising"])

Reader = Annotated[Actor, Depends(require_permission("advertising.campaign.read"))]
Manager = Annotated[Actor, Depends(require_permission("advertising.campaign.manage"))]
Reviewer = Annotated[Actor, Depends(require_permission("advertising.campaign.review"))]
Publisher = Annotated[Actor, Depends(require_permission("advertising.campaign.publish"))]
PlacementManager = Annotated[Actor, Depends(require_permission("advertising.placement.manage"))]

# Automated clients are counted but flagged so reports exclude them.
_BOT_UA = re.compile(
    r"bot|crawl|spider|slurp|preview|headless|lighthouse|curl|wget|python|httpclient|java/",
    re.IGNORECASE,
)
_DEDUP_WINDOW_SECONDS = 1800


def _campaign_view(row: Row) -> AdCampaignView:
    impressions, clicks = int(row["impressions"]), int(row["clicks"])
    ctr = (
        (Decimal(clicks) * 100 / Decimal(impressions)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
        if impressions
        else Decimal("0.00")
    )
    fields = {name: row[name] for name in AdCampaignView.model_fields if name != "metrics"}
    return AdCampaignView(
        **fields, metrics=AdCampaignMetrics(impressions=impressions, clicks=clicks, ctr_percent=ctr)
    )


async def _detail(conn: AsyncConnection[Row], campaign_id: uuid.UUID) -> AdCampaignDetail:
    campaign = await repo.get_campaign(conn, campaign_id)
    creatives = await repo.list_creatives(conn, campaign_id)
    placements = await repo.list_campaign_placements(conn, campaign_id)
    return AdCampaignDetail(
        campaign=_campaign_view(campaign),
        creatives=[CreativeView.model_validate(r) for r in creatives],
        placements=[AdPlacementLinkView.model_validate(r) for r in placements],
    )


def _check_landing_host(services: Services, url: str) -> None:
    """Creatives may only link to allow-listed hosts (no open redirect / phishing)."""
    host = url.removeprefix("https://").split("/", 1)[0].split(":", 1)[0].lower()
    if host not in services.settings.ad_landing_allowed_hosts:
        raise ValidationFailed(details=[{"field": "landing_url", "reason": "HOST_NOT_ALLOWED"}])


# --- public -------------------------------------------------------------------


@public_router.get("")
async def eligible_advertisements(
    services: ServicesDep,
    placement: Annotated[PlacementKey, Query()],
    region_id: uuid.UUID | None = None,
) -> Envelope[list[PublicAdView]]:
    async with services.db.transaction() as conn:
        rows = await repo.eligible_ads(conn, placement, region_id)
    return envelope([PublicAdView.model_validate(r) for r in rows])


@public_router.post("/events")
async def record_ad_event(
    body: AdEventInput, request: Request, services: ServicesDep
) -> Envelope[AdEventResult]:
    client = services.client_ip(request)
    await services.limiter.hit(AD_EVENT_PER_IP, client)
    user_agent = request.headers.get("user-agent", "")
    window = int(time.time()) // _DEDUP_WINDOW_SECONDS
    message = (
        f"ads:{body.event_type}:{body.ad_campaign_id}:{body.placement_id}:{client}:"
        f"{user_agent}:{window}"
    )
    dedup_key = hmac.new(
        services.settings.rate_limit_secret.get_secret_value().encode(),
        message.encode(),
        hashlib.sha256,
    ).hexdigest()
    is_bot = not user_agent or bool(_BOT_UA.search(user_agent))
    async with services.db.transaction() as conn:
        with domain_errors():
            recorded = await repo.record_event(
                conn, body.ad_campaign_id, body.placement_id, body.event_type, dedup_key, is_bot
            )
    return envelope(AdEventResult(recorded=recorded))


# --- advertisers and placements -----------------------------------------------------


@inventory_router.get("/advertisers")
async def list_advertisers(
    services: ServicesDep,
    actor: Reader,
    status_filter: Annotated[VerificationStatus | None, Query(alias="status")] = None,
) -> Envelope[list[AdvertiserView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_advertisers(conn, status_filter)
    return envelope([AdvertiserView.model_validate(r) for r in rows])


@inventory_router.post("/advertisers", status_code=status.HTTP_201_CREATED)
async def create_advertiser(
    body: AdvertiserInput, request: Request, services: ServicesDep, actor: Manager
) -> Envelope[AdvertiserView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            advertiser_id = await repo.insert_advertiser(
                conn, actor.profile_id, body.model_dump(mode="python")
            )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="advertising.advertiser.create",
            resource_type="advertiser",
            resource_id=advertiser_id,
        )
        return envelope(
            AdvertiserView.model_validate(await repo.get_advertiser(conn, advertiser_id))
        )


@inventory_router.put("/advertisers/{advertiser_id}")
async def update_advertiser(
    advertiser_id: uuid.UUID, body: AdvertiserInput, services: ServicesDep, actor: Manager
) -> Envelope[AdvertiserView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_advertiser(conn, advertiser_id, body.model_dump(mode="python"))
        return envelope(
            AdvertiserView.model_validate(await repo.get_advertiser(conn, advertiser_id))
        )


@inventory_router.post("/advertisers/{advertiser_id}/verification")
async def verify_advertiser(
    advertiser_id: uuid.UUID, body: AdvertiserVerification, services: ServicesDep, actor: Reviewer
) -> Envelope[AdvertiserView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.set_advertiser_status(conn, advertiser_id, body.decision)
        return envelope(
            AdvertiserView.model_validate(await repo.get_advertiser(conn, advertiser_id))
        )


@inventory_router.get("/placements")
async def list_placements(services: ServicesDep, actor: Reader) -> Envelope[list[PlacementView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_placements(conn)
    return envelope([PlacementView.model_validate(r) for r in rows])


@inventory_router.post("/placements", status_code=status.HTTP_201_CREATED)
async def create_placement(
    body: PlacementCreate, services: ServicesDep, actor: PlacementManager
) -> Envelope[PlacementView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            placement_id = await repo.insert_placement(
                conn, actor.profile_id, body.model_dump(mode="python")
            )
        return envelope(PlacementView.model_validate(await repo.get_placement(conn, placement_id)))


@inventory_router.put("/placements/{placement_id}")
async def update_placement(
    placement_id: uuid.UUID, body: PlacementUpdate, services: ServicesDep, actor: PlacementManager
) -> Envelope[PlacementView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_placement(conn, placement_id, body.model_dump(mode="python"))
        return envelope(PlacementView.model_validate(await repo.get_placement(conn, placement_id)))


# --- campaigns -----------------------------------------------------------------------


@campaign_router.get("")
async def list_campaigns(
    services: ServicesDep,
    actor: Reader,
    status_filter: Annotated[AdCampaignStatus | None, Query(alias="status")] = None,
    advertiser_id: uuid.UUID | None = None,
) -> Envelope[list[AdCampaignView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_campaigns(conn, status_filter, advertiser_id)
    return envelope([_campaign_view(r) for r in rows])


@campaign_router.post("", status_code=status.HTTP_201_CREATED)
async def create_campaign(
    body: AdCampaignCreate, request: Request, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            campaign_id = await repo.insert_campaign(
                conn, actor.profile_id, body.model_dump(mode="python")
            )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="advertising.campaign.create",
            resource_type="ad_campaign",
            resource_id=campaign_id,
        )
        return envelope(await _detail(conn, campaign_id))


@campaign_router.get("/{ad_id}")
async def get_campaign(
    ad_id: uuid.UUID, services: ServicesDep, actor: Reader
) -> Envelope[AdCampaignDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await _detail(conn, ad_id))


@campaign_router.patch("/{ad_id}")
async def update_campaign(
    ad_id: uuid.UUID, body: AdCampaignUpdate, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_campaign(conn, ad_id, body.model_dump(mode="python"))
        return envelope(await _detail(conn, ad_id))


@campaign_router.post("/{ad_id}/creatives", status_code=status.HTTP_201_CREATED)
async def add_creative(
    ad_id: uuid.UUID, body: CreativeInput, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    _check_landing_host(services, body.landing_url)
    async with services.db.transaction(actor.token.claims) as conn:
        await repo.get_campaign(conn, ad_id)
        with domain_errors():
            await repo.insert_creative(
                conn, ad_id, actor.profile_id, body.model_dump(mode="python")
            )
        return envelope(await _detail(conn, ad_id))


@campaign_router.put("/creatives/{creative_id}")
async def update_creative(
    creative_id: uuid.UUID, body: CreativeInput, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    _check_landing_host(services, body.landing_url)
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            campaign_id = await repo.update_creative(
                conn, creative_id, body.model_dump(mode="python")
            )
        return envelope(await _detail(conn, campaign_id))


@campaign_router.delete("/creatives/{creative_id}")
async def delete_creative(
    creative_id: uuid.UUID, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            campaign_id = await repo.delete_creative(conn, creative_id)
        return envelope(await _detail(conn, campaign_id))


@campaign_router.post("/{ad_id}/placements", status_code=status.HTTP_201_CREATED)
async def add_campaign_placement(
    ad_id: uuid.UUID, body: AdPlacementLinkInput, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        await repo.get_campaign(conn, ad_id)
        with domain_errors():
            await repo.insert_campaign_placement(conn, ad_id, body.placement_id, body.region_id)
        return envelope(await _detail(conn, ad_id))


@campaign_router.delete("/placements/{link_id}")
async def remove_campaign_placement(
    link_id: uuid.UUID, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            campaign_id = await repo.delete_campaign_placement(conn, link_id)
        return envelope(await _detail(conn, campaign_id))


async def _transition(
    services: Services, actor: Actor, ad_id: uuid.UUID, target: str, note: str | None
) -> AdCampaignDetail:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.set_campaign_status(conn, ad_id, target, note)
        return await _detail(conn, ad_id)


@campaign_router.post("/{ad_id}/submit-review")
async def submit_for_review(
    ad_id: uuid.UUID, services: ServicesDep, actor: Manager
) -> Envelope[AdCampaignDetail]:
    return envelope(await _transition(services, actor, ad_id, "in_review", None))


@campaign_router.post("/{ad_id}/review")
async def review_campaign(
    ad_id: uuid.UUID, body: ReviewDecision, services: ServicesDep, actor: Reviewer
) -> Envelope[AdCampaignDetail]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    return envelope(await _transition(services, actor, ad_id, body.decision, body.note))


@campaign_router.post("/{ad_id}/publish")
async def publish_campaign(
    ad_id: uuid.UUID, services: ServicesDep, actor: Publisher
) -> Envelope[AdCampaignDetail]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    return envelope(await _transition(services, actor, ad_id, "published", None))


@campaign_router.post("/{ad_id}/pause")
async def pause_campaign(
    ad_id: uuid.UUID, services: ServicesDep, actor: Publisher
) -> Envelope[AdCampaignDetail]:
    return envelope(await _transition(services, actor, ad_id, "paused", None))


@campaign_router.post("/{ad_id}/complete")
async def complete_campaign(
    ad_id: uuid.UUID, services: ServicesDep, actor: Publisher
) -> Envelope[AdCampaignDetail]:
    return envelope(await _transition(services, actor, ad_id, "completed", None))
