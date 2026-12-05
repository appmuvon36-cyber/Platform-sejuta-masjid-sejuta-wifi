"""Admin operations (API_CONTRACTS §10): permission-filtered work queues, user
search with limited projections, and maker-checker role governance.

Role grants follow RBAC §7: an identity admin requests a platform role for
someone else, a security admin approves it with a fresh step-up, and the
requester finalizes the grant. The database refuses an assignment that is not
backed by an approved, unexpired ``role_elevation`` request decided by the
named approver.
"""

from __future__ import annotations

import re
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, envelope
from app.core.errors import Conflict, Forbidden, ValidationFailed
from app.core.rows import found
from app.core.services import Services
from app.modules.audit.service import record_success
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import (
    ActorDep,
    ServicesDep,
    require_permission,
    require_recent_mfa,
)
from app.modules.operations.schemas import (
    AccountStatusChange,
    FinalizeRequest,
    QueueItem,
    Rejection,
    RequestStatus,
    Revocation,
    RoleDecision,
    RoleRequestCreate,
    RoleRequestView,
    UserDetail,
    UserMembershipView,
    UserRoleAssignmentView,
    UserView,
)

router = APIRouter(prefix="/admin", tags=["operations"])

UserReader = Annotated[Actor, Depends(require_permission("identity.user.read"))]
UserManager = Annotated[Actor, Depends(require_permission("identity.user.manage"))]
RoleRequester = Annotated[Actor, Depends(require_permission("identity.role.assign"))]
RoleApprover = Annotated[Actor, Depends(require_permission("identity.role.approve"))]

_EVIDENCE = re.compile(r"^role:([a-z][a-z_]{2,63})(?:;days:([0-9]{1,3}))?$")

# (key, label, permission, count statement, page). Statements are constants;
# each runs only for actors holding the permission, under RLS.
_QUEUES: tuple[tuple[str, str, str, str, str], ...] = (
    (
        "mosque_verification",
        "Verifikasi masjid",
        "mosque.verify",
        "select count(*) as n from mosque.mosques"
        " where verification_status in ('submitted', 'under_review')",
        "/admin/organizations",
    ),
    (
        "campaign_review",
        "Kampanye menunggu tinjauan",
        "campaign.review",
        "select count(*) as n from campaign.campaigns where status = 'under_review'",
        "/admin/campaigns",
    ),
    (
        "isp_applications",
        "Pendaftaran ISP",
        "isp_partner.review",
        "select count(*) as n from partner.isp_partners"
        " where application_status in ('submitted', 'under_review')",
        "/admin/organizations",
    ),
    (
        "sponsor_applications",
        "Pengajuan sponsor",
        "sponsorship.application.review",
        "select count(*) as n from sponsor.applications"
        " where status in ('submitted', 'under_review')",
        "/admin/sponsors",
    ),
    (
        "sponsor_verification",
        "Verifikasi sponsor",
        "sponsorship.sponsor.verify",
        "select count(*) as n from sponsor.sponsors where verification_status = 'pending'",
        "/admin/sponsors",
    ),
    (
        "agreement_activation",
        "Perjanjian sponsor draf",
        "sponsorship.agreement.activate",
        "select count(*) as n from sponsor.sponsorships where status = 'draft'",
        "/admin/sponsors",
    ),
    (
        "allocation_approval",
        "Alokasi dana menunggu persetujuan",
        "sponsorship.allocation.approve",
        "select count(*) as n from sponsor.allocations where status = 'proposed'",
        "/admin/sponsors",
    ),
    (
        "ad_review",
        "Iklan menunggu tinjauan",
        "advertising.campaign.review",
        "select count(*) as n from ads.ad_campaigns where status = 'in_review'",
        "/admin/sponsors",
    ),
    (
        "advertiser_verification",
        "Verifikasi pengiklan",
        "advertising.campaign.review",
        "select count(*) as n from ads.advertisers where verification_status = 'pending'",
        "/admin/sponsors",
    ),
    (
        "ledger_adjustments",
        "Penyesuaian ledger menunggu persetujuan",
        "finance.ledger_adjustment.approve",
        "select count(*) as n from finance.ledger_adjustments where status = 'pending'",
        "/finance/audit",
    ),
    (
        "settlement_approval",
        "Settlement mitra menunggu persetujuan",
        "finance.settlement.approve",
        "select count(*) as n from finance.settlements where status = 'submitted'",
        "/finance/payouts",
    ),
    (
        "reconciliation",
        "Transaksi belum direkonsiliasi",
        "finance.transaction.reconcile",
        "select count(*) as n from finance.transactions where status = 'recorded'",
        "/finance/reconciliation",
    ),
    (
        "support_unassigned",
        "Tiket bantuan belum ditangani",
        "support.ticket.manage",
        "select count(*) as n from support.tickets"
        " where assigned_to is null and status not in ('resolved', 'closed')",
        "/admin/support",
    ),
    (
        "role_requests",
        "Permintaan peran menunggu persetujuan",
        "identity.role.approve",
        "select count(*) as n from app.approval_requests"
        " where operation_type = 'role_elevation' and status = 'pending' and expires_at > now()",
        "/admin/users",
    ),
)

_ASSIGNMENTS = (
    "select ra.id, ra.profile_id, r.key as role_key, r.name as role_name, ra.scope_type,"
    " ra.scope_id, ra.grant_channel, app.staff_display_name(ra.granted_by) as granted_by_name,"
    " app.staff_display_name(ra.approved_by) as approved_by_name, ra.reason, ra.valid_from,"
    " ra.expires_at, ra.revoked_at, ra.revoke_reason"
    " from app.role_assignments ra join app.roles r on r.id = ra.role_id"
)

_USER = (
    "select p.id, p.display_name, p.status, p.created_at,"
    " array(select r.key from app.role_assignments ra join app.roles r on r.id = ra.role_id"
    " where ra.profile_id = p.id and ra.revoked_at is null and ra.valid_from <= now()"
    " and (ra.expires_at is null or ra.expires_at > now()) order by r.key) as active_roles"
    " from app.profiles p"
)

_REQUESTS = (
    "select ar.id, ar.resource_id as profile_id, p.display_name as profile_name,"
    " ar.evidence_reference, ar.reason,"
    " case when ar.status = 'pending' and ar.expires_at <= now() then 'expired'"
    "      else ar.status end as status,"
    " ar.requested_by, app.staff_display_name(ar.requested_by) as requested_by_name,"
    " ar.decided_by, app.staff_display_name(ar.decided_by) as decided_by_name, ar.decided_at,"
    " ar.decision_reason, ar.expires_at, ar.created_at,"
    " (select ra.id from app.role_assignments ra join app.roles r on r.id = ra.role_id"
    "   where ra.profile_id = ar.resource_id and ra.approved_by = ar.decided_by"
    "     and ra.granted_by = ar.requested_by and ra.created_at >= ar.decided_at"
    "     and 'role:' || r.key = split_part(ar.evidence_reference, ';', 1)"
    "   order by ra.created_at limit 1) as assignment_id"
    " from app.approval_requests ar left join app.profiles p on p.id = ar.resource_id"
    " where ar.operation_type = 'role_elevation'"
)


def _request_view(row: Row) -> RoleRequestView:
    match = _EVIDENCE.match(row["evidence_reference"] or "")
    return RoleRequestView.model_validate(
        {**row, "role_key": match.group(1) if match else "unknown"}
    )


async def _audit(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    action: str,
    resource_type: str,
    resource_id: uuid.UUID,
    metadata: dict[str, str] | None = None,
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


# --- queues --------------------------------------------------------------------


@router.get("/operations/queues")
async def operational_queues(services: ServicesDep, actor: ActorDep) -> Envelope[list[QueueItem]]:
    visible = [q for q in _QUEUES if actor.has_permission(q[2])]
    if not visible:
        raise Forbidden()
    items: list[QueueItem] = []
    async with services.db.transaction(actor.token.claims) as conn:
        for key, label, _, statement, link in visible:
            cursor = await conn.execute(statement)
            row = found(await cursor.fetchone())
            items.append(QueueItem(key=key, label=label, count=int(row["n"]), link_path=link))
    return envelope(items)


# --- users ---------------------------------------------------------------------------


@router.get("/users")
async def search_users(
    services: ServicesDep,
    actor: UserReader,
    q: Annotated[str | None, Query(min_length=2, max_length=80)] = None,
    staff_only: bool = False,
) -> Envelope[list[UserView]]:
    pattern = None
    if q is not None:
        pattern = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(
            _USER + " where (%(pattern)s::text is null or p.display_name ilike %(pattern)s"
            "        or p.id::text = %(q)s)"
            "   and (not %(staff)s or app.staff_display_name(p.id) is not null)"
            " order by p.display_name nulls last, p.created_at limit 100",
            {"pattern": pattern, "q": q, "staff": staff_only},
        )
        rows = await cursor.fetchall()
    return envelope([UserView.model_validate(r) for r in rows])


async def _user_detail(conn: AsyncConnection[Row], profile_id: uuid.UUID) -> UserDetail:
    cursor = await conn.execute(
        _USER + " where p.id = %s",
        (profile_id,),
    )
    user = found(await cursor.fetchone())
    cursor = await conn.execute(
        _ASSIGNMENTS + " where ra.profile_id = %s order by ra.revoked_at nulls first,"
        " ra.valid_from desc",
        (profile_id,),
    )
    assignments = await cursor.fetchall()
    cursor = await conn.execute(
        "select m.organization_id, o.display_name as organization_name, o.organization_type,"
        " r.key as role_key, m.status from app.organization_members m"
        " join app.roles r on r.id = m.role_id"
        " left join app.organizations o on o.id = m.organization_id"
        " where m.profile_id = %s order by m.created_at",
        (profile_id,),
    )
    memberships = await cursor.fetchall()
    return UserDetail(
        user=UserView.model_validate(user),
        role_assignments=[UserRoleAssignmentView.model_validate(a) for a in assignments],
        memberships=[
            UserMembershipView.model_validate(
                {**m, "organization_type": m["organization_type"] or "-"}
            )
            for m in memberships
        ],
    )


@router.get("/users/{user_id}")
async def get_user(
    user_id: uuid.UUID, services: ServicesDep, actor: UserReader
) -> Envelope[UserDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await _user_detail(conn, user_id))


@router.patch("/users/{user_id}/status")
async def change_user_status(
    user_id: uuid.UUID,
    body: AccountStatusChange,
    request: Request,
    services: ServicesDep,
    actor: UserManager,
) -> Envelope[UserDetail]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    if user_id == actor.profile_id:
        raise Forbidden("You cannot change your own account status.")
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            cursor = await conn.execute(
                "update app.profiles set status = %s where id = %s and status <> 'closed'"
                " returning id",
                (body.status, user_id),
            )
            found(await cursor.fetchone())
        await _audit(
            conn,
            services,
            request,
            actor,
            f"identity.user.{'suspend' if body.status == 'suspended' else 'reactivate'}",
            "profile",
            user_id,
            {"reason": body.reason},
        )
        return envelope(await _user_detail(conn, user_id))


# --- role governance ---------------------------------------------------------------------


@router.get("/role-requests")
async def list_role_requests(
    services: ServicesDep,
    actor: ActorDep,
    status_filter: Annotated[RequestStatus | None, Query(alias="status")] = None,
) -> Envelope[list[RoleRequestView]]:
    if not (
        actor.has_permission("identity.role.assign")
        or actor.has_permission("identity.role.approve")
    ):
        raise Forbidden()
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(_REQUESTS + " order by ar.created_at desc limit 200")
        rows = await cursor.fetchall()
    views = [_request_view(r) for r in rows]
    return envelope([v for v in views if status_filter is None or v.status == status_filter])


async def _get_request(conn: AsyncConnection[Row], request_id: uuid.UUID) -> RoleRequestView:
    cursor = await conn.execute(_REQUESTS + " and ar.id = %s", (request_id,))
    return _request_view(found(await cursor.fetchone()))


@router.post("/role-requests", status_code=status.HTTP_201_CREATED)
async def request_role(
    body: RoleRequestCreate, request: Request, services: ServicesDep, actor: RoleRequester
) -> Envelope[RoleRequestView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    if body.profile_id == actor.profile_id:
        raise Forbidden("You cannot request a role for yourself.")
    evidence = f"role:{body.role_key}" + (f";days:{body.valid_days}" if body.valid_days else "")
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(
            "select scope_type from app.roles where key = %s", (body.role_key,)
        )
        role = await cursor.fetchone()
        if role is None or role["scope_type"] != "platform":
            raise ValidationFailed(details=[{"field": "role_key", "reason": "NOT_A_PLATFORM_ROLE"}])
        cursor = await conn.execute(
            "select 1 from app.profiles where id = %s and status = 'active'", (body.profile_id,)
        )
        if await cursor.fetchone() is None:
            raise ValidationFailed(details=[{"field": "profile_id", "reason": "NOT_ACTIVE"}])
        with domain_errors():
            cursor = await conn.execute(
                "insert into app.approval_requests (operation_type, resource_type, resource_id,"
                " requested_by, reason, evidence_reference, expires_at, request_id)"
                " values ('role_elevation', 'profile', %s, %s, %s, %s,"
                " now() + interval '7 days', current_setting('request.id', true)) returning id",
                (body.profile_id, actor.profile_id, body.reason, evidence),
            )
            request_id: uuid.UUID = found(await cursor.fetchone())["id"]
        await _audit(
            conn,
            services,
            request,
            actor,
            "identity.role.request",
            "approval_request",
            request_id,
            {"role": body.role_key},
        )
        return envelope(await _get_request(conn, request_id))


async def _decide(
    services: Services,
    request: Request,
    actor: Actor,
    request_id: uuid.UUID,
    target: str,
    reason: str | None,
) -> RoleRequestView:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        current = await _get_request(conn, request_id)
        if current.requested_by == actor.profile_id or current.profile_id == actor.profile_id:
            raise Forbidden(
                "A different administrator must decide this request.",
                code="SELF_APPROVAL_FORBIDDEN",
            )
        with domain_errors():
            cursor = await conn.execute(
                "update app.approval_requests set status = %s, decided_by = %s, decided_at = now(),"
                " decision_reason = %s where id = %s and operation_type = 'role_elevation'"
                " returning id",
                (target, actor.profile_id, reason, request_id),
            )
            found(await cursor.fetchone())
        await _audit(
            conn,
            services,
            request,
            actor,
            f"identity.role.request.{target}",
            "approval_request",
            request_id,
        )
        return await _get_request(conn, request_id)


@router.post("/role-requests/{request_id}/approve")
async def approve_role_request(
    request_id: uuid.UUID,
    body: RoleDecision,
    request: Request,
    services: ServicesDep,
    actor: RoleApprover,
) -> Envelope[RoleRequestView]:
    return envelope(await _decide(services, request, actor, request_id, "approved", body.reason))


@router.post("/role-requests/{request_id}/reject")
async def reject_role_request(
    request_id: uuid.UUID,
    body: Rejection,
    request: Request,
    services: ServicesDep,
    actor: RoleApprover,
) -> Envelope[RoleRequestView]:
    return envelope(await _decide(services, request, actor, request_id, "rejected", body.reason))


@router.post("/role-requests/{request_id}/cancel")
async def cancel_role_request(
    request_id: uuid.UUID, services: ServicesDep, actor: RoleRequester
) -> Envelope[RoleRequestView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            cursor = await conn.execute(
                "update app.approval_requests set status = 'cancelled' where id = %s"
                " and requested_by = %s and operation_type = 'role_elevation' returning id",
                (request_id, actor.profile_id),
            )
            found(await cursor.fetchone())
        return envelope(await _get_request(conn, request_id))


@router.post("/role-assignments", status_code=status.HTTP_201_CREATED)
async def grant_role(
    body: FinalizeRequest, request: Request, services: ServicesDep, actor: RoleRequester
) -> Envelope[UserDetail]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(
            "select resource_id, evidence_reference, reason, decided_by, requested_by, status,"
            " expires_at > now() as fresh from app.approval_requests"
            " where id = %s and operation_type = 'role_elevation' for update",
            (body.approval_request_id,),
        )
        approval = found(await cursor.fetchone())
        if approval["requested_by"] != actor.profile_id:
            raise Forbidden("Only the requesting administrator can finalize this grant.")
        if approval["status"] != "approved" or not approval["fresh"]:
            raise Conflict(
                "The request is not approved or has expired.", code="INVALID_STATE_TRANSITION"
            )
        existing = await _get_request(conn, body.approval_request_id)
        if existing.assignment_id is not None:
            raise Conflict("This approval was already used.", code="CONFLICT")
        match = _EVIDENCE.match(approval["evidence_reference"] or "")
        if match is None:
            raise Conflict("The request does not name a role.", code="CONFLICT")
        role_key, days = match.group(1), match.group(2)
        with domain_errors():
            cursor = await conn.execute(
                "insert into app.role_assignments (profile_id, role_id, scope_type, granted_by,"
                " approved_by, reason, expires_at)"
                " select %(profile)s, r.id, 'platform', %(actor)s, %(approver)s, %(reason)s,"
                " case when %(days)s::int is null then null"
                "      else now() + make_interval(days => %(days)s::int) end"
                " from app.roles r where r.key = %(role)s and r.scope_type = 'platform'"
                " returning id",
                {
                    "profile": approval["resource_id"],
                    "actor": actor.profile_id,
                    "approver": approval["decided_by"],
                    "reason": approval["reason"][:500],
                    "days": int(days) if days else None,
                    "role": role_key,
                },
            )
            assignment_id: uuid.UUID = found(await cursor.fetchone())["id"]
        await _audit(
            conn,
            services,
            request,
            actor,
            "identity.role.grant",
            "role_assignment",
            assignment_id,
            {"role": role_key},
        )
        return envelope(await _user_detail(conn, approval["resource_id"]))


@router.delete("/role-assignments/{assignment_id}")
async def revoke_role(
    assignment_id: uuid.UUID,
    body: Revocation,
    request: Request,
    services: ServicesDep,
    actor: RoleRequester,
) -> Envelope[UserDetail]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            cursor = await conn.execute(
                "update app.role_assignments set revoked_at = now(), revoked_by = %s,"
                " revoke_reason = %s where id = %s and revoked_at is null returning profile_id",
                (actor.profile_id, body.reason, assignment_id),
            )
            profile_id: uuid.UUID = found(await cursor.fetchone())["profile_id"]
        await _audit(
            conn, services, request, actor, "identity.role.revoke", "role_assignment", assignment_id
        )
        return envelope(await _user_detail(conn, profile_id))
