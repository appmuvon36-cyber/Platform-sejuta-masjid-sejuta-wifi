"""Mosque portal use cases: registration, profile, board (pengurus) and
campaign requests (API_CONTRACTS §4; RBAC: mosque_admin / mosque_operator).

Authorization is checked twice: here against the actor's grants (with audited
denials) and again by RLS/guards in Postgres. Platform-side actions (verifying
a mosque, approving or publishing a campaign) are not part of this module.
"""

from __future__ import annotations

import re
import secrets
import unicodedata
import uuid
from typing import Any

from fastapi import Request
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.errors import Conflict, NotFound
from app.core.rate_limit import MOSQUE_REGISTER_PER_ACTOR
from app.core.request_context import get_request_id
from app.core.services import Services, user_agent_summary
from app.core.types import AreaView, GeoPoint
from app.modules.audit.repository import AuditEntry, insert_event
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ensure_permission
from app.modules.mosque import repository as repo
from app.modules.mosque.schemas import (
    AddressView,
    BoardMemberInput,
    BoardMemberUpdate,
    BoardMemberView,
    CampaignCreateRequest,
    CampaignDetailView,
    CampaignEventView,
    CampaignUpdateRequest,
    MosqueCampaignView,
    MosqueMembershipView,
    MosqueProfile,
    MosqueRegistrationRequest,
    MosqueUpdateRequest,
    RegionView,
)

_NON_SLUG = re.compile(r"[^a-z0-9]+")


def make_slug(name: str, max_length: int) -> str:
    """ASCII slug of the name plus a random suffix, so concurrent names never collide."""
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    base = _NON_SLUG.sub("-", ascii_name.lower()).strip("-") or "masjid"
    suffix = secrets.token_hex(3)
    return f"{base[: max_length - len(suffix) - 1].rstrip('-')}-{suffix}"


def _audit(
    request: Request,
    services: Services,
    actor: Actor,
    action: str,
    resource_type: str,
    resource_id: uuid.UUID | None,
    metadata: dict[str, Any] | None = None,
) -> AuditEntry:
    return AuditEntry(
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        outcome="success",
        request_id=get_request_id(),
        actor_profile_id=actor.profile_id,
        ip_hash=services.ip_hash(request),
        user_agent_summary=user_agent_summary(request),
        metadata=metadata or {},
    )


def _profile(row: Row, actor: Actor) -> MosqueProfile:
    region = (
        RegionView(id=row["region_id"], code=row["region_code"], name=row["region_name"])
        if row["region_id"] and row["region_code"]
        else None
    )
    address = None
    if row["address_id"]:
        location = (
            GeoPoint(latitude=float(row["latitude"]), longitude=float(row["longitude"]))
            if row["latitude"] is not None
            else None
        )
        address = AddressView(
            area=AreaView(**{name: row[name] for name in AreaView.model_fields}),
            postal_code=row["postal_code"],
            address_line=row["address_line"],
            location=location,
        )
    return MosqueProfile(
        id=row["id"],
        organization_id=row["organization_id"],
        organization_status=row["organization_status"],
        slug=row["slug"],
        name=row["name"],
        description=row["description"],
        mosque_type=row["mosque_type"],
        capacity_estimate=row["capacity_estimate"],
        verification_status=row["verification_status"],
        verification_note=row["verification_note"],
        public_visibility=row["public_visibility"],
        submitted_at=row["submitted_at"],
        verified_at=row["verified_at"],
        region=region,
        address=address,
        version=row["version"],
        can_manage=actor.has_permission(
            "mosque.profile.update", organization_id=row["organization_id"]
        ),
    )


async def _load_mosque(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> Row:
    row = await repo.get_mosque(conn, mosque_id)
    if row is None:  # absent or outside the actor's scope (RLS)
        raise NotFound()
    return row


async def _gate(
    services: Services, request: Request, actor: Actor, permission: str, row: Row
) -> None:
    """Organization grant, or a platform grant covering the mosque's region."""
    if actor.has_permission(permission, region_id=row["region_id"]):
        return
    await ensure_permission(
        services, request, actor, permission, organization_id=row["organization_id"]
    )


# --- registration and context -------------------------------------------------


async def register(
    services: Services, request: Request, actor: Actor, body: MosqueRegistrationRequest
) -> MosqueProfile:
    await services.limiter.hit(MOSQUE_REGISTER_PER_ACTOR, str(actor.profile_id))
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            mosque_id = await repo.register_mosque(
                conn,
                legal_name=body.organization_legal_name,
                registration_number=body.registration_number,
                name=body.name,
                slug=make_slug(body.name, 120),
                description=body.description,
                mosque_type=body.mosque_type,
                capacity=body.capacity_estimate,
                address=body.address,
            )
            await insert_event(
                conn, _audit(request, services, actor, "mosque.register", "mosque", mosque_id)
            )
            row = await _load_mosque(conn, mosque_id)
    # The new membership grants mosque_admin; reflect it without a new login.
    return _profile(row, actor).model_copy(update={"can_manage": True})


async def my_mosques(services: Services, actor: Actor) -> list[MosqueMembershipView]:
    async with services.db.transaction(actor.token.claims) as conn:
        memberships = await repo.my_memberships(conn)
        views = []
        for m in memberships:
            row = await repo.mosque_of_org(conn, m["organization_id"])
            views.append(
                MosqueMembershipView(
                    organization_id=m["organization_id"],
                    organization_name=m["organization_name"],
                    organization_status=m["organization_status"],
                    role=m["role"],
                    mosque=_profile(row, actor) if row else None,
                )
            )
    return views


# --- profile ------------------------------------------------------------------


async def get_profile(services: Services, actor: Actor, mosque_id: uuid.UUID) -> MosqueProfile:
    async with services.db.transaction(actor.token.claims) as conn:
        return _profile(await _load_mosque(conn, mosque_id), actor)


async def update_profile(
    services: Services,
    request: Request,
    actor: Actor,
    mosque_id: uuid.UUID,
    body: MosqueUpdateRequest,
) -> MosqueProfile:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await _gate(services, request, actor, "mosque.profile.update", row)
            new_address = (
                await repo.save_address(conn, row["address_id"], body.address)
                if body.address
                else None
            )
            updated = await repo.update_mosque(
                conn,
                {
                    "id": mosque_id,
                    "version": body.version,
                    "name": body.name,
                    "description": body.description,
                    "type": body.mosque_type,
                    "capacity": body.capacity_estimate,
                    "visible": body.public_visibility,
                    "address": new_address,
                },
            )
            if not updated:
                raise Conflict("The profile was changed by someone else.", code="VERSION_CONFLICT")
            changed = sorted(
                k for k, v in body.model_dump(exclude={"version"}).items() if v is not None
            )
            await insert_event(
                conn,
                _audit(
                    request,
                    services,
                    actor,
                    "mosque.profile.update",
                    "mosque",
                    mosque_id,
                    {"fields": changed},
                ),
            )
            return _profile(await _load_mosque(conn, mosque_id), actor)


async def submit_for_verification(
    services: Services, request: Request, actor: Actor, mosque_id: uuid.UUID
) -> MosqueProfile:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await ensure_permission(
                services,
                request,
                actor,
                "mosque.profile.update",
                organization_id=row["organization_id"],
            )
            if row["address_id"] is None:
                raise Conflict("Complete the mosque address first.", code="ADDRESS_REQUIRED")
            if not await repo.submit_verification(conn, mosque_id):
                raise Conflict(
                    "This action is not allowed in the current state.",
                    code="INVALID_STATE_TRANSITION",
                )
            await insert_event(
                conn,
                _audit(request, services, actor, "mosque.verification.submit", "mosque", mosque_id),
            )
            return _profile(await _load_mosque(conn, mosque_id), actor)


# --- board (pengurus) ---------------------------------------------------------


def _board(row: Row) -> BoardMemberView:
    return BoardMemberView(**{name: row[name] for name in BoardMemberView.model_fields})


async def list_board(
    services: Services, actor: Actor, mosque_id: uuid.UUID
) -> list[BoardMemberView]:
    async with services.db.transaction(actor.token.claims) as conn:
        await _load_mosque(conn, mosque_id)
        return [_board(r) for r in await repo.list_board(conn, mosque_id)]


async def add_board_member(
    services: Services, request: Request, actor: Actor, mosque_id: uuid.UUID, body: BoardMemberInput
) -> BoardMemberView:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await _gate(services, request, actor, "mosque.member.manage", row)
            created = await repo.insert_board(conn, {"mosque": mosque_id, **body.model_dump()})
            if created is None:
                raise NotFound()
            await insert_event(
                conn,
                _audit(
                    request, services, actor, "mosque.board.create", "mosque_member", created["id"]
                ),
            )
            return _board(created)


async def update_board_member(
    services: Services,
    request: Request,
    actor: Actor,
    mosque_id: uuid.UUID,
    member_id: uuid.UUID,
    body: BoardMemberUpdate,
) -> BoardMemberView:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await _gate(services, request, actor, "mosque.member.manage", row)
            updated = await repo.update_board(
                conn, {"id": member_id, "mosque": mosque_id, **body.model_dump()}
            )
            if updated is None:
                raise NotFound()
            await insert_event(
                conn,
                _audit(request, services, actor, "mosque.board.update", "mosque_member", member_id),
            )
            return _board(updated)


async def remove_board_member(
    services: Services, request: Request, actor: Actor, mosque_id: uuid.UUID, member_id: uuid.UUID
) -> None:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            row = await _load_mosque(conn, mosque_id)
            await _gate(services, request, actor, "mosque.member.manage", row)
            if not await repo.delete_board(conn, member_id, mosque_id):
                raise NotFound()
            await insert_event(
                conn,
                _audit(request, services, actor, "mosque.board.delete", "mosque_member", member_id),
            )


# --- campaigns ----------------------------------------------------------------


def _campaign(row: Row) -> MosqueCampaignView:
    return MosqueCampaignView(**{name: row[name] for name in MosqueCampaignView.model_fields})


async def _campaign_detail(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID
) -> CampaignDetailView:
    row = await repo.get_campaign(conn, campaign_id)
    if row is None:
        raise NotFound()
    areas = await repo.list_areas(conn, campaign_id)
    events = await repo.list_events(conn, campaign_id)
    return CampaignDetailView(
        **_campaign(row).model_dump(),
        eligibility_areas=[AreaView(**{n: a[n] for n in AreaView.model_fields}) for a in areas],
        events=[CampaignEventView(**e) for e in events],
    )


async def _load_campaign_scope(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID
) -> tuple[Row, Row]:
    campaign = await repo.get_campaign(conn, campaign_id)
    if campaign is None:
        raise NotFound()
    mosque = await _load_mosque(conn, campaign["mosque_id"])
    return campaign, mosque


async def list_campaigns(
    services: Services, actor: Actor, mosque_id: uuid.UUID
) -> list[MosqueCampaignView]:
    async with services.db.transaction(actor.token.claims) as conn:
        await _load_mosque(conn, mosque_id)
        return [_campaign(r) for r in await repo.list_campaigns(conn, mosque_id)]


async def create_campaign(
    services: Services,
    request: Request,
    actor: Actor,
    mosque_id: uuid.UUID,
    body: CampaignCreateRequest,
) -> CampaignDetailView:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            mosque = await _load_mosque(conn, mosque_id)
            if not actor.has_permission("campaign.create", region_id=mosque["region_id"]):
                await ensure_permission(
                    services,
                    request,
                    actor,
                    "campaign.request.create",
                    organization_id=mosque["organization_id"],
                )
            campaign_id = await repo.insert_campaign(
                conn,
                {
                    "mosque": mosque_id,
                    "slug": make_slug(body.title, 140),
                    "title": body.title,
                    "summary": body.summary,
                    "description": body.description,
                    "deadline": body.collection_deadline,
                },
            )
            await repo.replace_areas(conn, campaign_id, body.eligibility_areas)
            await insert_event(
                conn,
                _audit(
                    request,
                    services,
                    actor,
                    "campaign.create",
                    "campaign",
                    campaign_id,
                    {"mosque_id": str(mosque_id)},
                ),
            )
            return await _campaign_detail(conn, campaign_id)


async def get_campaign(
    services: Services, actor: Actor, campaign_id: uuid.UUID
) -> CampaignDetailView:
    async with services.db.transaction(actor.token.claims) as conn:
        return await _campaign_detail(conn, campaign_id)


async def _require_editable(
    services: Services, request: Request, actor: Actor, campaign: Row, mosque: Row
) -> None:
    if not actor.has_permission("campaign.create", region_id=mosque["region_id"]):
        await ensure_permission(
            services,
            request,
            actor,
            "campaign.request.create",
            organization_id=mosque["organization_id"],
        )
    if not campaign["editable"]:
        raise Conflict("The campaign can no longer be edited.", code="INVALID_STATE_TRANSITION")


async def update_campaign(
    services: Services,
    request: Request,
    actor: Actor,
    campaign_id: uuid.UUID,
    body: CampaignUpdateRequest,
) -> CampaignDetailView:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            campaign, mosque = await _load_campaign_scope(conn, campaign_id)
            await _require_editable(services, request, actor, campaign, mosque)
            ok = await repo.update_campaign(
                conn,
                {
                    "id": campaign_id,
                    "version": body.version,
                    "title": body.title,
                    "summary": body.summary,
                    "description": body.description,
                    "deadline": body.collection_deadline,
                },
            )
            if not ok:
                raise Conflict("The campaign was changed by someone else.", code="VERSION_CONFLICT")
            await insert_event(
                conn, _audit(request, services, actor, "campaign.update", "campaign", campaign_id)
            )
            return await _campaign_detail(conn, campaign_id)


async def replace_eligibility(
    services: Services, request: Request, actor: Actor, campaign_id: uuid.UUID, areas: list[Any]
) -> CampaignDetailView:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            campaign, mosque = await _load_campaign_scope(conn, campaign_id)
            await _require_editable(services, request, actor, campaign, mosque)
            await repo.replace_areas(conn, campaign_id, areas)
            await insert_event(
                conn,
                _audit(
                    request,
                    services,
                    actor,
                    "campaign.eligibility.update",
                    "campaign",
                    campaign_id,
                    {"areas": len(areas)},
                ),
            )
            return await _campaign_detail(conn, campaign_id)


async def transition(
    services: Services,
    request: Request,
    actor: Actor,
    campaign_id: uuid.UUID,
    *,
    to_status: str,
    from_statuses: list[str],
    action: str,
) -> CampaignDetailView:
    """Mosque-side transitions: submit for review, or cancel an unsent draft."""
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            _, mosque = await _load_campaign_scope(conn, campaign_id)
            if not actor.has_permission("campaign.create", region_id=mosque["region_id"]):
                await ensure_permission(
                    services,
                    request,
                    actor,
                    "campaign.request.create",
                    organization_id=mosque["organization_id"],
                )
            if not await repo.set_campaign_status(conn, campaign_id, to_status, from_statuses):
                raise Conflict(
                    "This action is not allowed in the current state.",
                    code="INVALID_STATE_TRANSITION",
                )
            await insert_event(
                conn, _audit(request, services, actor, action, "campaign", campaign_id)
            )
            return await _campaign_detail(conn, campaign_id)
