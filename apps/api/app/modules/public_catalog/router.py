"""Public discovery endpoints (API_CONTRACTS §3).

Only verified, publicly visible mosques and published campaigns are returned,
with aggregate progress counts. Search and pagination are bounded (limit ≤ 100)
and rate limited per client (Roadmap Phase 03 acceptance).
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Path, Query, Request
from pydantic import BaseModel

from app.core.envelope import Envelope, Pagination, envelope
from app.core.errors import NotFound
from app.core.pagination import (
    DEFAULT_LIMIT,
    MAX_LIMIT,
    as_datetime,
    as_int,
    as_text,
    as_uuid,
    decode_cursor,
    next_cursor,
)
from app.core.rate_limit import PUBLIC_SEARCH_PER_IP
from app.core.services import Services
from app.core.storage import PUBLIC_MEDIA_BUCKET
from app.core.types import CITY_CODE, PROVINCE_CODE, RESOURCE_REF, AreaView, GeoPoint
from app.modules.identity.dependencies import ServicesDep
from app.modules.public_catalog import repository as repo

router = APIRouter(prefix="/public", tags=["public"])

_REGION_CODE = r"^[a-z0-9][a-z0-9-]{1,62}$"
SearchTerm = Annotated[str | None, Query(min_length=2, max_length=80)]
Limit = Annotated[int, Query(ge=1, le=MAX_LIMIT)]
Cursor = Annotated[str | None, Query(max_length=512)]
Ref = Annotated[str, Path(pattern=RESOURCE_REF, max_length=140)]
CampaignSort = Literal["newest", "closest_to_target"]


class PlatformStats(BaseModel):
    verified_mosques: int
    open_campaigns: int
    campaigns_target_reached: int
    active_services: int
    valid_interests: int


class RegionRef(BaseModel):
    code: str
    name: str


class CampaignProgress(BaseModel):
    target_interest_count: int
    valid_interest_count: int
    percent: int


class FeaturedCampaign(BaseModel):
    id: uuid.UUID
    slug: str
    status: str
    collection_deadline: datetime | None
    progress: CampaignProgress
    accepting_interest: bool


class MosqueSummary(BaseModel):
    id: uuid.UUID
    slug: str
    name: str
    mosque_type: str | None
    verified_at: datetime | None
    region: RegionRef | None
    area: AreaView
    address_line: str | None
    location: GeoPoint | None
    featured_campaign: FeaturedCampaign | None


class BoardMember(BaseModel):
    full_name: str
    position_title: str


class MosqueDetail(BaseModel):
    id: uuid.UUID
    slug: str
    name: str
    description: str | None
    mosque_type: str | None
    verified_at: datetime | None
    region: RegionRef | None
    area: AreaView
    address_line: str | None
    location: GeoPoint | None
    board: list[BoardMember]
    campaigns: list[CampaignSummary]


class CampaignSummary(BaseModel):
    id: uuid.UUID
    slug: str
    title: str
    summary: str
    status: str
    published_at: datetime | None
    collection_deadline: datetime | None
    target_reached_at: datetime | None
    progress: CampaignProgress
    accepting_interest: bool
    mosque_id: uuid.UUID
    mosque_slug: str
    mosque_name: str
    region: RegionRef | None
    area: AreaView
    cover_image_url: str | None


class CampaignPhoto(BaseModel):
    id: uuid.UUID
    title: str
    caption: str | None
    image_url: str


class PublicCampaignDetail(CampaignSummary):
    description: str | None
    photos: list[CampaignPhoto]


MosqueDetail.model_rebuild()


def _progress(target: int, valid: int) -> CampaignProgress:
    percent = min(100, (valid * 100) // target) if target > 0 else 0
    return CampaignProgress(
        target_interest_count=target, valid_interest_count=valid, percent=percent
    )


def _accepting(status: str, deadline: datetime | None) -> bool:
    return status in repo.ACCEPTING_STATUSES and (deadline is None or deadline > datetime.now(UTC))


def _area(row: dict[str, Any]) -> AreaView:
    return AreaView(**{name: row.get(name) for name in AreaView.model_fields})


def _region(row: dict[str, Any]) -> RegionRef | None:
    if row.get("region_code") is None:
        return None
    return RegionRef(code=row["region_code"], name=row["region_name"])


def _location(row: dict[str, Any]) -> GeoPoint | None:
    if row.get("latitude") is None or row.get("longitude") is None:
        return None
    return GeoPoint(latitude=float(row["latitude"]), longitude=float(row["longitude"]))


def _mosque_summary(row: dict[str, Any]) -> MosqueSummary:
    featured = None
    if row["fc_id"] is not None:
        featured = FeaturedCampaign(
            id=row["fc_id"],
            slug=row["fc_slug"],
            status=row["fc_status"],
            collection_deadline=row["fc_deadline"],
            progress=_progress(row["fc_target"], row["fc_valid"]),
            accepting_interest=_accepting(row["fc_status"], row["fc_deadline"]),
        )
    return MosqueSummary(
        id=row["id"],
        slug=row["slug"],
        name=row["name"],
        mosque_type=row["mosque_type"],
        verified_at=row["verified_at"],
        region=_region(row),
        area=_area(row),
        address_line=row["address_line"],
        location=_location(row),
        featured_campaign=featured,
    )


def _media_url(services: Services, path: str | None) -> str | None:
    return services.storage.public_url(PUBLIC_MEDIA_BUCKET, path) if path else None


def _campaign_summary(services: Services, row: dict[str, Any]) -> CampaignSummary:
    return CampaignSummary(
        id=row["campaign_id"],
        slug=row["campaign_slug"],
        title=row["title"],
        summary=row["summary"],
        status=row["status"],
        published_at=row["published_at"],
        collection_deadline=row["collection_deadline"],
        target_reached_at=row["target_reached_at"],
        progress=_progress(row["target_interest_count"], row["valid_interest_count"]),
        accepting_interest=_accepting(row["status"], row["collection_deadline"]),
        mosque_id=row["mosque_id"],
        mosque_slug=row["mosque_slug"],
        mosque_name=row["mosque_name"],
        region=_region(row),
        area=_area(row),
        cover_image_url=_media_url(services, row["cover_path"]),
    )


async def _throttle(services: ServicesDep, request: Request) -> None:
    await services.limiter.hit(PUBLIC_SEARCH_PER_IP, services.client_ip(request))


@router.get("/platform")
async def platform(request: Request, services: ServicesDep) -> Envelope[PlatformStats]:
    """Aggregate, non-identifying programme figures for the public home page."""
    await _throttle(services, request)
    async with services.db.transaction() as conn:
        row = await repo.platform_stats(conn)
    return envelope(PlatformStats(**row))


@router.get("/mosques")
async def list_mosques(
    request: Request,
    services: ServicesDep,
    q: SearchTerm = None,
    province_code: Annotated[str | None, Query(pattern=PROVINCE_CODE)] = None,
    city_code: Annotated[str | None, Query(pattern=CITY_CODE)] = None,
    region_code: Annotated[str | None, Query(pattern=_REGION_CODE)] = None,
    limit: Limit = DEFAULT_LIMIT,
    cursor: Cursor = None,
) -> Envelope[list[MosqueSummary]]:
    await _throttle(services, request)
    after = None
    if cursor:
        name, mosque_id = decode_cursor(cursor, (as_text, as_uuid))
        after = (name, mosque_id)
    query = repo.MosqueQuery(
        q=q,
        province_code=province_code,
        city_code=city_code,
        region_code=region_code,
        after=after,
        limit=limit,
    )
    async with services.db.transaction() as conn:
        rows = await repo.search_mosques(conn, query)
    return envelope(
        [_mosque_summary(r) for r in rows[:limit]],
        Pagination(limit=limit, next_cursor=next_cursor(rows, limit, ("name", "id"))),
    )


@router.get("/mosques/{mosque_ref}")
async def mosque_detail(
    mosque_ref: Ref, request: Request, services: ServicesDep
) -> Envelope[MosqueDetail]:
    await _throttle(services, request)
    async with services.db.transaction() as conn:
        row = await repo.get_mosque(conn, mosque_ref)
        if row is None:
            raise NotFound()
        board = await repo.public_board(conn, row["id"])
        campaigns = await repo.search_campaigns(
            conn,
            repo.CampaignQuery(
                q=None,
                mosque_id=row["id"],
                province_code=None,
                city_code=None,
                region_code=None,
                accepting_only=False,
                closest_to_target=False,
                after_gap=None,
                after=None,
                limit=20,
            ),
        )
    return envelope(
        MosqueDetail(
            id=row["id"],
            slug=row["slug"],
            name=row["name"],
            description=row["description"],
            mosque_type=row["mosque_type"],
            verified_at=row["verified_at"],
            region=_region(row),
            area=_area(row),
            address_line=row["address_line"],
            location=_location(row),
            board=[BoardMember(**b) for b in board],
            campaigns=[_campaign_summary(services, c) for c in campaigns[:20]],
        )
    )


@router.get("/campaigns")
async def list_campaigns(
    request: Request,
    services: ServicesDep,
    q: SearchTerm = None,
    mosque_id: uuid.UUID | None = None,
    province_code: Annotated[str | None, Query(pattern=PROVINCE_CODE)] = None,
    city_code: Annotated[str | None, Query(pattern=CITY_CODE)] = None,
    region_code: Annotated[str | None, Query(pattern=_REGION_CODE)] = None,
    accepting_only: bool = False,
    sort: CampaignSort = "newest",
    limit: Limit = DEFAULT_LIMIT,
    cursor: Cursor = None,
) -> Envelope[list[CampaignSummary]]:
    """``sort=closest_to_target`` ranks campaigns by how few valid interests
    they still need (home page catalogue); ``newest`` is the default."""
    await _throttle(services, request)
    closest = sort == "closest_to_target"
    after_gap = None
    after = None
    if cursor and closest:
        after_gap, published_at, campaign_id = decode_cursor(cursor, (as_int, as_datetime, as_uuid))
        after = (published_at, campaign_id)
    elif cursor:
        published_at, campaign_id = decode_cursor(cursor, (as_datetime, as_uuid))
        after = (published_at, campaign_id)
    query = repo.CampaignQuery(
        q=q,
        mosque_id=mosque_id,
        province_code=province_code,
        city_code=city_code,
        region_code=region_code,
        accepting_only=accepting_only,
        closest_to_target=closest,
        after_gap=after_gap,
        after=after,
        limit=limit,
    )
    async with services.db.transaction() as conn:
        rows = await repo.search_campaigns(conn, query)
    keys = (
        ("target_gap", "published_at", "campaign_id")
        if closest
        else ("published_at", "campaign_id")
    )
    return envelope(
        [_campaign_summary(services, r) for r in rows[:limit]],
        Pagination(limit=limit, next_cursor=next_cursor(rows, limit, keys)),
    )


@router.get("/campaigns/{campaign_ref}")
async def campaign_detail(
    campaign_ref: Ref, request: Request, services: ServicesDep
) -> Envelope[PublicCampaignDetail]:
    await _throttle(services, request)
    async with services.db.transaction() as conn:
        row = await repo.get_campaign(conn, campaign_ref)
        if row is None:
            raise NotFound()
        photos = await repo.campaign_photos(conn, row["mosque_id"])
    summary = _campaign_summary(services, row)
    return envelope(
        PublicCampaignDetail(
            **summary.model_dump(),
            description=row["description"],
            photos=[
                CampaignPhoto(
                    id=p["id"],
                    title=p["title"],
                    caption=p["caption"],
                    image_url=services.storage.public_url(PUBLIC_MEDIA_BUCKET, p["image_path"]),
                )
                for p in photos
            ],
        )
    )
