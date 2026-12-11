"""Platform review (API_CONTRACTS §4, §10): mosque verification (the
organization status follows it in the database), mosque document review,
province readiness metrics and campaign review/publication.

Every endpoint needs a platform-wide grant (operational regions were removed,
ADR 0009). Each change is checked here (with audited denials) and again by the
database guards.
"""

from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Query, Request, Response, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, envelope
from app.core.errors import Conflict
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
    CampaignDecision,
    CampaignStatus,
    DocumentReview,
    GeoProvinceMetrics,
    MosqueDecision,
    MosqueStatus,
    PlatformOverview,
)

router = APIRouter(prefix="/admin", tags=["review"])

Search = Annotated[str | None, Query(min_length=2, max_length=80)]

_MOSQUE = """
select m.id, m.organization_id, o.legal_name as organization_legal_name,
       o.status as organization_status, o.registration_number, m.name, m.slug, m.mosque_type,
       m.verification_status, m.verification_note, m.public_visibility, m.submitted_at,
       m.verified_at, m.created_at, p.name as province_name, ct.name as city_name,
       d.name as district_name, vl.name as village_name, a.address_line,
       (select count(*) from mosque.mosque_documents md where md.mosque_id = m.id)
         as document_count,
       (select count(*) from campaign.campaigns c where c.mosque_id = m.id) as campaign_count
  from mosque.mosques m
  join app.organizations o on o.id = m.organization_id
  left join app.addresses a on a.id = m.address_id
  left join app.provinces p on p.code = a.province_code
  left join app.cities ct on ct.code = a.city_code
  left join app.districts d on d.code = a.district_code
  left join app.villages vl on vl.code = a.village_code
"""

_CAMPAIGN = """
select c.id, c.mosque_id, m.name as mosque_name, p.name as province_name, c.title, c.summary,
       c.status, c.target_interest_count, c.public_progress_count as valid_interest_count,
       c.submitted_at, c.approved_at, c.published_at, c.collection_deadline, c.created_at
  from campaign.campaigns c
  join mosque.mosques m on m.id = c.mosque_id
  left join app.addresses a on a.id = m.address_id
  left join app.provinces p on p.code = a.province_code
"""

# Per province of the mosque address: mosques and campaigns visible to the actor
# (RLS) and the public progress counters only. Collecting = open for interest
# (target and collected refer to these); in progress = target reached through
# activation; active = service running or renewing; live = published and not ended.
_GEO_PROVINCES = """
with per_mosque as (
  select a.province_code,
         m.verification_status = 'verified' as verified,
         count(c.id) filter (where c.status in ('published', 'collecting', 'paused')) as collecting,
         count(c.id) filter (where c.status in ('target_reached', 'isp_validation',
           'customer_confirmation', 'installation', 'activation_pending')) as in_progress,
         count(c.id) filter (where c.status in ('active', 'renewal_review', 'renewed')) as active,
         count(c.id) filter (where c.status not in ('draft', 'under_review', 'changes_required',
           'approved', 'rejected', 'cancelled', 'expired')) as live,
         coalesce(sum(c.target_interest_count)
           filter (where c.status in ('published', 'collecting', 'paused')), 0) as target,
         coalesce(sum(c.public_progress_count)
           filter (where c.status in ('published', 'collecting', 'paused')), 0) as collected,
         coalesce(sum(c.public_progress_count)
           filter (where c.status not in ('draft', 'under_review', 'changes_required',
             'approved', 'rejected', 'cancelled', 'expired')), 0) as valid
    from mosque.mosques m
    join app.addresses a on a.id = m.address_id
    left join campaign.campaigns c on c.mosque_id = m.id
   group by m.id, a.province_code, m.verification_status
)
select p.code, p.name,
       count(*)::int as mosques_total,
       (count(*) filter (where pm.verified))::int as mosques_verified,
       (count(*) filter (where pm.verified and pm.live = 0))::int as mosques_without_campaign,
       sum(pm.collecting)::int as campaigns_collecting,
       sum(pm.in_progress)::int as campaigns_in_progress,
       sum(pm.active)::int as campaigns_active,
       sum(pm.target)::int as target_interests,
       sum(pm.collected)::int as collected_interests,
       sum(pm.valid)::int as valid_interests
  from per_mosque pm
  join app.provinces p on p.code = pm.province_code
 group by p.code, p.name
 order by p.name
"""

# Programme totals for the Super Admin home and reports, over the base tables
# (under RLS) rather than the public projections, so a mosque its managers hide
# from the directory still counts. Status groups match _GEO_PROVINCES; valid
# interests are the transactional progress counters of live campaigns.
_OVERVIEW = """
select
  (select count(*) from mosque.mosques where verification_status = 'verified')::int
    as verified_mosques,
  (select count(*) from campaign.campaigns
    where status in ('published', 'collecting', 'paused'))::int as open_campaigns,
  (select count(*) from campaign.campaigns where target_reached_at is not null)::int
    as campaigns_target_reached,
  (select count(*) from campaign.campaigns
    where status in ('active', 'renewal_review', 'renewed'))::int as active_services,
  (select coalesce(sum(public_progress_count), 0) from campaign.campaigns
    where status not in ('draft', 'under_review', 'changes_required', 'approved', 'rejected',
                         'cancelled', 'expired'))::int as valid_interests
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


def _mosque_view(row: Row) -> AdminMosqueView:
    return AdminMosqueView.model_validate(row)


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
    await ensure_permission(services, request, actor, "mosque.read_scoped")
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
    await ensure_permission(services, request, actor, "mosque.read_scoped")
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
            await ensure_permission(services, request, actor, "mosque.verify")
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
            await _load_mosque(conn, mosque_id)
            await ensure_permission(services, request, actor, "mosque.document.review")
            cursor = await conn.execute(
                "select scan_status from mosque.mosque_documents where id = %s and mosque_id = %s",
                (document_id, mosque_id),
            )
            document = found(await cursor.fetchone())
            if body.decision == "approved" and document["scan_status"] != "clean":
                raise Conflict(
                    "The document has not passed the malware scan yet.", code="DOCUMENT_NOT_SCANNED"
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


# --- province metrics ------------------------------------------------------------------


@router.get("/geo/provinces")
async def geo_provinces(
    request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[list[GeoProvinceMetrics]]:
    """Readiness metrics per province of the mosque address for the geo dashboard.
    Only aggregate counts (no household data); needs both platform read grants so
    no count is silently cut by RLS."""
    await ensure_permission(services, request, actor, "mosque.read_scoped")
    await ensure_permission(services, request, actor, "campaign.read_scoped")
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(_GEO_PROVINCES)
        rows = await cursor.fetchall()
    return envelope([GeoProvinceMetrics.model_validate(r) for r in rows])


@router.get("/overview")
async def overview(
    request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[PlatformOverview]:
    """Programme totals for the Super Admin home and reports (aggregate counts only).
    Needs both platform read grants so no count is silently cut by RLS."""
    await ensure_permission(services, request, actor, "mosque.read_scoped")
    await ensure_permission(services, request, actor, "campaign.read_scoped")
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(_OVERVIEW)
        row = await cursor.fetchone()
    if row is None:  # an aggregate query always returns one row
        raise RuntimeError("overview returned no row")
    return envelope(PlatformOverview.model_validate(row))


# --- campaigns -------------------------------------------------------------------------


@router.get("/campaigns")
async def list_campaigns(
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
    campaign_status: Annotated[CampaignStatus | None, Query(alias="status")] = None,
    q: Search = None,
) -> Envelope[list[AdminCampaignView]]:
    await ensure_permission(services, request, actor, "campaign.read_scoped")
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
                "select c.status from campaign.campaigns c where c.id = %s", (campaign_id,)
            )
            current = found(await cursor.fetchone())
            await ensure_permission(services, request, actor, permission)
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
