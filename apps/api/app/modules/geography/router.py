"""Public administrative geography and operational regions (API_CONTRACTS §3).

The reference tables hold the official Kemendagri codes loaded by migration
data imports; the API only reads them. Lists are naturally bounded (one
parent's children), so they are returned whole.
"""

from __future__ import annotations

import uuid
from typing import Annotated, LiteralString

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel

from app.core.envelope import Envelope, envelope
from app.core.rate_limit import PUBLIC_SEARCH_PER_IP
from app.core.types import CITY_CODE, DISTRICT_CODE, PROVINCE_CODE
from app.modules.identity.dependencies import ServicesDep

router = APIRouter(prefix="/public", tags=["public"])


class AreaItem(BaseModel):
    code: str
    name: str


class RegionItem(BaseModel):
    id: uuid.UUID
    code: str
    name: str


async def _list(
    services: ServicesDep, request: Request, sql: LiteralString, params: tuple[str, ...]
) -> list[AreaItem]:
    await services.limiter.hit(PUBLIC_SEARCH_PER_IP, services.client_ip(request))
    async with services.db.transaction() as conn:
        cursor = await conn.execute(sql, params)
        return [AreaItem(code=row["code"], name=row["name"]) for row in await cursor.fetchall()]


@router.get("/geography/provinces")
async def provinces(request: Request, services: ServicesDep) -> Envelope[list[AreaItem]]:
    return envelope(
        await _list(services, request, "select code, name from app.provinces order by code", ())
    )


@router.get("/geography/cities")
async def cities(
    request: Request,
    services: ServicesDep,
    province_code: Annotated[str, Query(pattern=PROVINCE_CODE)],
) -> Envelope[list[AreaItem]]:
    sql = "select code, name from app.cities where province_code = %s order by code"
    return envelope(await _list(services, request, sql, (province_code,)))


@router.get("/geography/districts")
async def districts(
    request: Request,
    services: ServicesDep,
    city_code: Annotated[str, Query(pattern=CITY_CODE)],
) -> Envelope[list[AreaItem]]:
    sql = "select code, name from app.districts where city_code = %s order by code"
    return envelope(await _list(services, request, sql, (city_code,)))


@router.get("/geography/villages")
async def villages(
    request: Request,
    services: ServicesDep,
    district_code: Annotated[str, Query(pattern=DISTRICT_CODE)],
) -> Envelope[list[AreaItem]]:
    sql = "select code, name from app.villages where district_code = %s order by code"
    return envelope(await _list(services, request, sql, (district_code,)))


@router.get("/regions")
async def regions(request: Request, services: ServicesDep) -> Envelope[list[RegionItem]]:
    """Published operational regions only (RLS hides drafts from anonymous callers)."""
    await services.limiter.hit(PUBLIC_SEARCH_PER_IP, services.client_ip(request))
    async with services.db.transaction() as conn:
        cursor = await conn.execute(
            "select id, code, name from app.regions where status = 'published' order by name"
        )
        rows = await cursor.fetchall()
    return envelope([RegionItem(id=r["id"], code=r["code"], name=r["name"]) for r in rows])
