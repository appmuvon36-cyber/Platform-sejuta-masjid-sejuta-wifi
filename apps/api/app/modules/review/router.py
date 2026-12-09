"""Platform review (API_CONTRACTS §4, §10): mosque verification and region
assignment (the organization status follows it in the database), mosque
document review, operational regions and campaign review/publication.

Lists need the read permission in any scope; RLS then limits the rows to the
actor's regions. Every change is checked against the row's region here (with
audited denials) and again by the guards of migration 0015.
"""

from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Query, Request, Response, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, envelope
from app.core.errors import Conflict, NotFound, ValidationFailed
from app.core.rows import found
from app.core.services import Services
from app.modules.audit.service import record_success
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ActorDep, ServicesDep, ensure_permission
from app.modules.mosque.schemas import CampaignDetailView
from app.modules.mosque.service import campaign_detail
from app.modules.review.schemas import (
    AdminCampaignView,
    AdminMosqueView,
    AdminRegionRef,
    AdminRegionView,
    CampaignDecision,
    CampaignStatus,
    DocumentReview,
    GeoRegionMetrics,
    MosqueDecision,
    MosqueRegionChange,
    MosqueStatus,
    RegionAreaCreate,
    RegionAreaView,
    RegionCreate,
    RegionUpdate,
)

router = APIRouter(prefix="/admin", tags=["review"])

Search = Annotated[str | None, Query(min_length=2, max_length=80)]

_MOSQUE = """
select m.id, m.organization_id, o.legal_name as organization_legal_name,
       o.status as organization_status, o.registration_number, m.name, m.slug, m.mosque_type,
       m.verification_status, m.verification_note, m.public_visibility, m.submitted_at,
       m.verified_at, m.created_at, m.region_id, r.code as region_code, r.name as region_name,
       sr.id as suggested_id, sr.code as suggested_code, sr.name as suggested_name,
       p.name as province_name, ct.name as city_name, d.name as district_name,
       vl.name as village_name, a.address_line,
       (select count(*) from mosque.mosque_documents md where md.mosque_id = m.id)
         as document_count,
       (select count(*) from campaign.campaigns c where c.mosque_id = m.id) as campaign_count
  from mosque.mosques m
  join app.organizations o on o.id = m.organization_id
  left join app.regions r on r.id = m.region_id
  left join app.addresses a on a.id = m.address_id
  left join app.provinces p on p.code = a.province_code
  left join app.cities ct on ct.code = a.city_code
  left join app.districts d on d.code = a.district_code
  left join app.villages vl on vl.code = a.village_code
  left join lateral (
    select rg.id, rg.code, rg.name
      from app.region_areas ra join app.regions rg on rg.id = ra.region_id
     where rg.status = 'published' and ra.province_code = a.province_code
       and (ra.city_code is null or ra.city_code = a.city_code)
     order by ra.city_code nulls last, rg.name
     limit 1
  ) sr on true
"""

_CAMPAIGN = """
select c.id, c.mosque_id, m.name as mosque_name, r.name as region_name, c.title, c.summary,
       c.status, c.target_interest_count, c.public_progress_count as valid_interest_count,
       (select count(*) from campaign.campaign_eligibility_areas ea where ea.campaign_id = c.id)
         as area_count,
       c.submitted_at, c.approved_at, c.published_at, c.collection_deadline, c.created_at
  from campaign.campaigns c
  join mosque.mosques m on m.id = c.mosque_id
  left join app.regions r on r.id = m.region_id
"""

_REGION_AREAS = """
select ra.id, ra.region_id, ra.province_code, p.name as province_name, ra.city_code,
       ct.name as city_name
  from app.region_areas ra
  left join app.provinces p on p.code = ra.province_code
  left join app.cities ct on ct.code = ra.city_code
"""

_REGIONS = """
select r.id, r.code, r.name, r.status, r.published_at,
       (select count(*) from mosque.mosques m where m.region_id = r.id) as mosque_count
  from app.regions r
"""

# Per published region: mosques and campaigns visible to the actor (RLS) and the
# public progress counters only. Collecting = open for interest (target and
# collected refer to these); in progress = target reached through activation;
# active = service running or renewing; live = published and not ended.
_GEO_REGIONS = """
with c as (
  select m.region_id, m.id as mosque_id, c.status, c.target_interest_count as target,
         c.public_progress_count as progress,
         c.status in ('published', 'collecting', 'paused') as collecting,
         c.status not in ('draft', 'under_review', 'changes_required', 'approved',
                          'rejected', 'cancelled', 'expired') as live
    from campaign.campaigns c join mosque.mosques m on m.id = c.mosque_id
)
select r.id, r.code, r.name,
       (select count(*) from app.region_areas ra where ra.region_id = r.id) as area_count,
       (select count(*) from mosque.mosques m where m.region_id = r.id) as mosques_total,
       (select count(*) from mosque.mosques m
         where m.region_id = r.id and m.verification_status = 'verified') as mosques_verified,
       (select count(*) from mosque.mosques m
         where m.region_id = r.id and m.verification_status = 'verified'
           and not exists (select 1 from c where c.mosque_id = m.id and c.live))
         as mosques_without_campaign,
       (select count(*) from c where c.region_id = r.id and c.collecting) as campaigns_collecting,
       (select count(*) from c where c.region_id = r.id and c.status in ('target_reached',
          'isp_validation', 'customer_confirmation', 'installation', 'activation_pending'))
         as campaigns_in_progress,
       (select count(*) from c where c.region_id = r.id
           and c.status in ('active', 'renewal_review', 'renewed')) as campaigns_active,
       (select coalesce(sum(c.target), 0) from c where c.region_id = r.id and c.collecting)::int
         as target_interests,
       (select coalesce(sum(c.progress), 0) from c where c.region_id = r.id and c.collecting)::int
         as collected_interests,
       (select coalesce(sum(c.progress), 0) from c where c.region_id = r.id and c.live)::int
         as valid_interests
  from app.regions r
 where r.status = 'published'
 order by r.name
"""

# Mosque verification: decision -> allowed current statuses (DB guard agrees).
_MOSQUE_FROM: dict[str, list[str]] = {
    "under_review": ["submitted"],
    "verified": ["under_review", "suspended"],
    "rejected": ["under_review"],
    "suspended": ["verified"],
}

# Campaign decisions: target -> (permission, allowed current statuses).
_CAMPAIGN_RULES: dict[str, tuple[str, list[str]]] = {
    "approved": ("campaign.review", ["under_review"]),
    "changes_required": ("campaign.review", ["under_review"]),
    "rejected": ("campaign.review", ["under_review"]),
    "published": ("campaign.publish", ["approved"]),
    "collecting": ("campaign.publish", ["published", "paused"]),
    "paused": ("campaign.publish", ["published", "collecting"]),
    "cancelled": (
        "campaign.publish",
        [
            "draft",
            "changes_required",
            "approved",
            "published",
            "collecting",
            "paused",
            "target_reached",
        ],
    ),
}


def _pattern(q: str | None) -> str | None:
    if q is None:
        return None
    return "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


def _holds(actor: Actor, permission: str) -> bool:
    """The actor holds the permission in some scope (platform or a region)."""
    return any(grant.permission == permission for grant in actor.effective_grants())


async def _require_any(services: Services, request: Request, actor: Actor, permission: str) -> None:
    if not _holds(actor, permission):
        await ensure_permission(services, request, actor, permission)


def _region(row: Row, prefix: str) -> AdminRegionRef | None:
    if row[f"{prefix}_id"] is None:
        return None
    return AdminRegionRef(
        id=row[f"{prefix}_id"], code=row[f"{prefix}_code"], name=row[f"{prefix}_name"]
    )


def _mosque_view(row: Row) -> AdminMosqueView:
    data: dict[str, Any] = {k: row[k] for k in AdminMosqueView.model_fields if k in row}
    data["region"] = _region(row, "region")
    data["suggested_region"] = _region(row, "suggested")
    return AdminMosqueView.model_validate(data)


async def _load_mosque(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_MOSQUE + " where m.id = %s", (mosque_id,))
    return found(await cursor.fetchone())


async def _audit(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    action: str,
    resource_type: str,
    resource_id: uuid.UUID,
    metadata: dict[str, Any] | None = None,
) -> None:
    await record_success(
        conn,
        services,
        request,
        actor,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        metadata=metadata,
    )


# --- mosques -------------------------------------------------------------------------


@router.get("/mosques")
async def list_mosques(
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
    verification_status: MosqueStatus | None = None,
    q: Search = None,
) -> Envelope[list[AdminMosqueView]]:
    await _require_any(services, request, actor, "mosque.read_scoped")
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(
            _MOSQUE + " where (%(status)s::text is null or m.verification_status = %(status)s)"
            "   and (%(pattern)s::text is null or m.name ilike %(pattern)s"
            "        or o.legal_name ilike %(pattern)s or ct.name ilike %(pattern)s)"
            " order by m.submitted_at desc nulls last, m.created_at desc limit 200",
            {"status": verification_status, "pattern": _pattern(q)},
        )
        rows = await cursor.fetchall()
    return envelope([_mosque_view(r) for r in rows])


@router.get("/mosques/{mosque_id}")
async def get_mosque(
    mosque_id: uuid.UUID, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[AdminMosqueView]:
    await _require_any(services, request, actor, "mosque.read_scoped")
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(_mosque_view(await _load_mosque(conn, mosque_id)))


@router.post("/mosques/{mosque_id}/verification")
async def decide_mosque(
    mosque_id: uuid.UUID,
    body: MosqueDecision,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[AdminMosqueView]:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await ensure_permission(
                services, request, actor, "mosque.verify", region_id=row["region_id"]
            )
            if body.decision == "verified" and row["region_id"] is None:
                raise Conflict(
                    "The mosque must be assigned to a region first.",
                    code="MOSQUE_REGION_REQUIRED",
                )
            cursor = await conn.execute(
                "update mosque.mosques set verification_status = %(to)s,"
                " verification_note = %(note)s where id = %(id)s"
                " and verification_status = any(%(from)s) returning id",
                {
                    "to": body.decision,
                    "note": body.note,
                    "id": mosque_id,
                    "from": _MOSQUE_FROM[body.decision],
                },
            )
            if await cursor.fetchone() is None:
                raise Conflict(
                    "This action is not allowed in the current state.",
                    code="INVALID_STATE_TRANSITION",
                )
            await _audit(
                conn,
                services,
                request,
                actor,
                f"mosque.verification.{body.decision}",
                "mosque",
                mosque_id,
                {"from": row["verification_status"], "note": body.note},
            )
            return envelope(_mosque_view(await _load_mosque(conn, mosque_id)))


@router.put("/mosques/{mosque_id}/region")
async def assign_region(
    mosque_id: uuid.UUID,
    body: MosqueRegionChange,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[AdminMosqueView]:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await ensure_permission(
                services, request, actor, "mosque.update_scoped", region_id=body.region_id
            )
            if row["region_id"] is not None:
                await ensure_permission(
                    services, request, actor, "mosque.update_scoped", region_id=row["region_id"]
                )
            cursor = await conn.execute(
                "select 1 from app.regions where id = %s and status = 'published'",
                (body.region_id,),
            )
            if await cursor.fetchone() is None:
                raise ValidationFailed(details=[{"field": "region_id", "reason": "UNKNOWN_REGION"}])
            await conn.execute(
                "update mosque.mosques set region_id = %s where id = %s",
                (body.region_id, mosque_id),
            )
            await _audit(
                conn,
                services,
                request,
                actor,
                "mosque.region.assign",
                "mosque",
                mosque_id,
                {
                    "from": str(row["region_id"]) if row["region_id"] else None,
                    "to": str(body.region_id),
                },
            )
            return envelope(_mosque_view(await _load_mosque(conn, mosque_id)))


@router.post("/mosques/{mosque_id}/documents/{document_id}/review")
async def review_document(
    mosque_id: uuid.UUID,
    document_id: uuid.UUID,
    body: DocumentReview,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Response:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await ensure_permission(
                services, request, actor, "mosque.document.review", region_id=row["region_id"]
            )
            cursor = await conn.execute(
                "select scan_status, uploaded_by from mosque.mosque_documents"
                " where id = %s and mosque_id = %s",
                (document_id, mosque_id),
            )
            document = found(await cursor.fetchone())
            if body.decision == "approved" and document["scan_status"] != "clean":
                raise Conflict(
                    "The document has not passed the malware scan yet.", code="DOCUMENT_NOT_SCANNED"
                )
            if document["uploaded_by"] == actor.profile_id:
                raise Conflict(
                    "A different person must approve this action.", code="SELF_APPROVAL_FORBIDDEN"
                )
            await conn.execute(
                "update mosque.mosque_documents set review_status = %(decision)s,"
                " review_note = %(note)s, reviewed_by = app.current_profile_id(),"
                " reviewed_at = now() where id = %(id)s",
                {"decision": body.decision, "note": body.note, "id": document_id},
            )
            await _audit(
                conn,
                services,
                request,
                actor,
                f"mosque.document.{body.decision}",
                "mosque_document",
                document_id,
                {"mosque_id": str(mosque_id)},
            )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- operational regions ---------------------------------------------------------------


async def _regions(
    conn: AsyncConnection[Row], region_id: uuid.UUID | None
) -> list[AdminRegionView]:
    cursor = await conn.execute(
        _REGIONS + " where (%(id)s::uuid is null or r.id = %(id)s) order by r.name limit 500",
        {"id": region_id},
    )
    regions = await cursor.fetchall()
    cursor = await conn.execute(
        _REGION_AREAS + " where (%(id)s::uuid is null or ra.region_id = %(id)s)"
        " order by ra.province_code, ra.city_code nulls first",
        {"id": region_id},
    )
    areas: dict[uuid.UUID, list[RegionAreaView]] = {}
    for area in await cursor.fetchall():
        areas.setdefault(area["region_id"], []).append(RegionAreaView.model_validate(area))
    return [AdminRegionView.model_validate({**r, "areas": areas.get(r["id"], [])}) for r in regions]


async def _region_detail(conn: AsyncConnection[Row], region_id: uuid.UUID) -> AdminRegionView:
    views = await _regions(conn, region_id)
    if not views:
        raise NotFound()
    return views[0]


@router.get("/regions")
async def list_regions(
    request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[list[AdminRegionView]]:
    await ensure_permission(services, request, actor, "region.manage")
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await _regions(conn, None))


@router.get("/geo/regions")
async def geo_regions(
    request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[list[GeoRegionMetrics]]:
    """Regional readiness metrics for the geo dashboard: only regions in which the
    actor may read both mosques and campaigns (so no count is silently cut by RLS),
    and only aggregate counts (no household data)."""
    await _require_any(services, request, actor, "mosque.read_scoped")
    await _require_any(services, request, actor, "campaign.read_scoped")
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(_GEO_REGIONS)
        rows = await cursor.fetchall()
    return envelope(
        [
            GeoRegionMetrics.model_validate(r)
            for r in rows
            if actor.has_permission("mosque.read_scoped", region_id=r["id"])
            and actor.has_permission("campaign.read_scoped", region_id=r["id"])
        ]
    )


@router.post("/regions", status_code=status.HTTP_201_CREATED)
async def create_region(
    body: RegionCreate, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[AdminRegionView]:
    await ensure_permission(services, request, actor, "region.manage")
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            cursor = await conn.execute(
                "insert into app.regions (code, name, created_by)"
                " values (%s, %s, app.current_profile_id()) returning id",
                (body.code, body.name),
            )
            region_id = found(await cursor.fetchone())["id"]
            await _audit(
                conn,
                services,
                request,
                actor,
                "region.create",
                "region",
                region_id,
                {"code": body.code},
            )
            return envelope(await _region_detail(conn, region_id))


@router.patch("/regions/{region_id}")
async def update_region(
    region_id: uuid.UUID,
    body: RegionUpdate,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[AdminRegionView]:
    await ensure_permission(services, request, actor, "region.manage")
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            if body.status == "published":
                cursor = await conn.execute(
                    "select 1 from app.region_areas where region_id = %s limit 1", (region_id,)
                )
                if await cursor.fetchone() is None:
                    raise Conflict(
                        "Add at least one area before publishing the region.",
                        code="REGION_AREA_REQUIRED",
                    )
            cursor = await conn.execute(
                "update app.regions set name = coalesce(%(name)s, name),"
                " status = coalesce(%(status)s, status),"
                " published_at = case when coalesce(%(status)s, status) = 'published'"
                "                     then coalesce(published_at, now()) else published_at end,"
                " updated_by = app.current_profile_id()"
                " where id = %(id)s returning id",
                {"name": body.name, "status": body.status, "id": region_id},
            )
            found(await cursor.fetchone())
            await _audit(
                conn,
                services,
                request,
                actor,
                "region.update",
                "region",
                region_id,
                {"fields": sorted(k for k, v in body.model_dump().items() if v is not None)},
            )
            return envelope(await _region_detail(conn, region_id))


@router.post("/regions/{region_id}/areas", status_code=status.HTTP_201_CREATED)
async def add_region_area(
    region_id: uuid.UUID,
    body: RegionAreaCreate,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[AdminRegionView]:
    await ensure_permission(services, request, actor, "region.manage")
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            await _region_detail(conn, region_id)
            await conn.execute(
                "insert into app.region_areas (region_id, province_code, city_code)"
                " values (%s, %s, %s)",
                (region_id, body.province_code, body.city_code),
            )
            await _audit(
                conn,
                services,
                request,
                actor,
                "region.area.add",
                "region",
                region_id,
                {"province_code": body.province_code, "city_code": body.city_code},
            )
            return envelope(await _region_detail(conn, region_id))


@router.delete("/regions/{region_id}/areas/{area_id}")
async def remove_region_area(
    region_id: uuid.UUID,
    area_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[AdminRegionView]:
    await ensure_permission(services, request, actor, "region.manage")
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            cursor = await conn.execute(
                "delete from app.region_areas where id = %s and region_id = %s",
                (area_id, region_id),
            )
            if cursor.rowcount != 1:
                raise NotFound()
            await _audit(
                conn,
                services,
                request,
                actor,
                "region.area.remove",
                "region",
                region_id,
                {"area_id": str(area_id)},
            )
            return envelope(await _region_detail(conn, region_id))


# --- campaigns -------------------------------------------------------------------------


@router.get("/campaigns")
async def list_campaigns(
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
    campaign_status: Annotated[CampaignStatus | None, Query(alias="status")] = None,
    q: Search = None,
) -> Envelope[list[AdminCampaignView]]:
    await _require_any(services, request, actor, "campaign.read_scoped")
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(
            _CAMPAIGN + " where (%(status)s::text is null or c.status = %(status)s)"
            "   and (%(pattern)s::text is null or c.title ilike %(pattern)s"
            "        or m.name ilike %(pattern)s)"
            " order by c.submitted_at desc nulls last, c.created_at desc limit 200",
            {"status": campaign_status, "pattern": _pattern(q)},
        )
        rows = await cursor.fetchall()
    return envelope([AdminCampaignView.model_validate(r) for r in rows])


@router.post("/campaigns/{campaign_id}/decision")
async def decide_campaign(
    campaign_id: uuid.UUID,
    body: CampaignDecision,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[CampaignDetailView]:
    permission, from_statuses = _CAMPAIGN_RULES[body.to_status]
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            cursor = await conn.execute(
                "select c.status, m.region_id from campaign.campaigns c"
                " join mosque.mosques m on m.id = c.mosque_id where c.id = %s",
                (campaign_id,),
            )
            current = found(await cursor.fetchone())
            await ensure_permission(
                services, request, actor, permission, region_id=current["region_id"]
            )
            await conn.execute(
                "select set_config('app.reason_code', %s, true)", (body.reason or "",)
            )
            cursor = await conn.execute(
                "update campaign.campaigns set status = %(to)s"
                " where id = %(id)s and status = any(%(from)s) returning id",
                {"to": body.to_status, "id": campaign_id, "from": from_statuses},
            )
            if await cursor.fetchone() is None:
                raise Conflict(
                    "This action is not allowed in the current state.",
                    code="INVALID_STATE_TRANSITION",
                )
            await _audit(
                conn,
                services,
                request,
                actor,
                f"campaign.{body.to_status}",
                "campaign",
                campaign_id,
                {"from": current["status"], "reason": body.reason},
            )
            return envelope(await campaign_detail(conn, campaign_id))
