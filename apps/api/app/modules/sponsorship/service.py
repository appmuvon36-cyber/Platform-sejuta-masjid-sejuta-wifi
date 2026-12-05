"""Sponsorship use cases: inquiry, onboarding, verification, agreements,
allocations and impact reporting (IMPLEMENTATION_ROADMAP Phase 09).

Authorization is decided here from server-side grants; the database enforces
the same rules again (RLS + guards) and owns state transitions, separation of
duties and the "allocations never exceed funded amount" invariant.
"""

from __future__ import annotations

import uuid
from datetime import date
from decimal import Decimal

from fastapi import Request
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.errors import Forbidden, NotFound, ValidationFailed
from app.core.rows import found
from app.core.services import Services
from app.modules.audit.service import record_success
from app.modules.identity.actor import Actor
from app.modules.sponsorship import repository as repo
from app.modules.sponsorship.schemas import (
    AgreementCreate,
    AgreementDetail,
    AgreementUpdate,
    AgreementView,
    AllocationCreate,
    AllocationView,
    ApplicationCreate,
    ApplicationView,
    ImpactReportCreate,
    ImpactReportView,
    OwnSponsorView,
    SponsorAgreementDetail,
    SponsorAgreementView,
    SponsorAllocationView,
    SponsorSummary,
    SponsorView,
)


def application_view(row: Row) -> ApplicationView:
    return ApplicationView.model_validate(row)


def agreement_view(row: Row) -> AgreementView:
    return AgreementView.model_validate(row)


def sponsor_agreement_view(row: Row) -> SponsorAgreementView:
    return SponsorAgreementView.model_validate(
        {name: row[name] for name in SponsorAgreementView.model_fields}
    )


def own_sponsor_organization(actor: Actor) -> uuid.UUID:
    """The sponsor organization whose portal the actor may use (RBAC §5)."""
    for membership in actor.memberships:
        if (
            membership.organization_type == "sponsor"
            and membership.status == "active"
            and actor.has_permission(
                "sponsorship.own.read", organization_id=membership.organization_id
            )
        ):
            return membership.organization_id
    raise Forbidden()


async def _own_sponsor(conn: AsyncConnection[Row], actor: Actor) -> Row:
    sponsor = await repo.get_sponsor_by_organization(conn, own_sponsor_organization(actor))
    if sponsor is None:
        raise NotFound()
    return sponsor


async def submit_application(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    body: ApplicationCreate,
) -> ApplicationView:
    with domain_errors():
        row = await repo.insert_application(conn, actor.profile_id, body.model_dump(mode="python"))
    await record_success(
        conn,
        services,
        request,
        actor,
        action="sponsorship.application.submit",
        resource_type="sponsor_application",
        resource_id=row["id"],
    )
    return application_view(row)


async def withdraw_application(
    conn: AsyncConnection[Row], actor: Actor, application_id: uuid.UUID
) -> ApplicationView:
    with domain_errors():
        updated = await repo.set_application_status(
            conn,
            application_id,
            status="withdrawn",
            reviewer=None,
            note=None,
            applicant=actor.profile_id,
        )
    if updated is None:
        raise NotFound()
    row = found(await repo.get_application(conn, application_id))
    return application_view(row)


async def review_application(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    application_id: uuid.UUID,
    decision: str,
    note: str | None,
) -> ApplicationView:
    with domain_errors():
        if decision == "accepted":
            await repo.accept_application(conn, application_id, note)
        else:
            if decision == "rejected" and note is None:
                raise ValidationFailed(details=[{"field": "note", "reason": "REQUIRED"}])
            updated = await repo.set_application_status(
                conn, application_id, status=decision, reviewer=actor.profile_id, note=note
            )
            if updated is None:
                raise NotFound()
            await record_success(
                conn,
                services,
                request,
                actor,
                action=f"sponsorship.application.{decision}",
                resource_type="sponsor_application",
                resource_id=application_id,
            )
    row = await repo.get_application(conn, application_id)
    if row is None:
        raise NotFound()
    return application_view(row)


async def verify_sponsor(
    conn: AsyncConnection[Row],
    sponsor_id: uuid.UUID,
    decision: str,
    risk_status: str,
    reason: str | None,
) -> SponsorView:
    if decision in ("rejected", "suspended") and reason is None:
        raise ValidationFailed(details=[{"field": "reason", "reason": "REQUIRED"}])
    with domain_errors():
        updated = await repo.update_sponsor_verification(
            conn, sponsor_id, decision=decision, risk_status=risk_status, reason=reason
        )
    if updated is None:
        raise NotFound()
    row = found(await repo.get_sponsor(conn, sponsor_id))
    return SponsorView.model_validate(row)


def _check_period(start: date, end: date) -> None:
    if end <= start:
        raise ValidationFailed(details=[{"field": "end_date", "reason": "OUT_OF_RANGE"}])


async def create_agreement(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    body: AgreementCreate,
) -> AgreementView:
    _check_period(body.start_date, body.end_date)
    with domain_errors():
        agreement_id = await repo.insert_agreement(conn, body.model_dump(mode="python"))
    await record_success(
        conn,
        services,
        request,
        actor,
        action="sponsorship.agreement.create",
        resource_type="sponsorship",
        resource_id=agreement_id,
        metadata={"sponsor_id": str(body.sponsor_id)},
    )
    row = found(await repo.get_agreement(conn, agreement_id))
    return agreement_view(row)


async def update_agreement(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    agreement_id: uuid.UUID,
    body: AgreementUpdate,
) -> AgreementView:
    _check_period(body.start_date, body.end_date)
    with domain_errors():
        updated = await repo.update_agreement(conn, agreement_id, body.model_dump(mode="python"))
    if updated is None:
        raise NotFound()
    await record_success(
        conn,
        services,
        request,
        actor,
        action="sponsorship.agreement.update",
        resource_type="sponsorship",
        resource_id=agreement_id,
    )
    row = found(await repo.get_agreement(conn, agreement_id))
    return agreement_view(row)


async def change_agreement_status(
    conn: AsyncConnection[Row], agreement_id: uuid.UUID, status: str, reason: str | None
) -> AgreementView:
    with domain_errors():
        updated = await repo.set_agreement_status(conn, agreement_id, status, reason)
    if updated is None:
        raise NotFound()
    row = found(await repo.get_agreement(conn, agreement_id))
    return agreement_view(row)


async def agreement_detail(conn: AsyncConnection[Row], agreement_id: uuid.UUID) -> AgreementDetail:
    row = await repo.get_agreement(conn, agreement_id)
    if row is None:
        raise NotFound()
    allocations = await repo.list_allocations(conn, agreement_id=agreement_id, status=None)
    reports = await repo.list_impact_reports(conn, agreement_id=agreement_id, published_only=False)
    return AgreementDetail(
        agreement=agreement_view(row),
        allocations=[AllocationView.model_validate(a) for a in allocations],
        impact_reports=[ImpactReportView.model_validate(r) for r in reports],
    )


async def propose_allocation(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    agreement_id: uuid.UUID,
    body: AllocationCreate,
) -> AllocationView:
    if (body.campaign_id is None) == (body.service_id is None):
        raise ValidationFailed(details=[{"field": "campaign_id", "reason": "EXACTLY_ONE_TARGET"}])
    try:
        with domain_errors():
            allocation_id = await repo.insert_allocation(
                conn, agreement_id, actor.profile_id, body.model_dump(mode="python")
            )
    except LookupError as exc:
        raise NotFound() from exc
    await record_success(
        conn,
        services,
        request,
        actor,
        action="sponsorship.allocation.propose",
        resource_type="sponsor_allocation",
        resource_id=allocation_id,
        metadata={"sponsorship_id": str(agreement_id)},
    )
    rows = await repo.list_allocations(conn, agreement_id=agreement_id, status=None)
    return next(AllocationView.model_validate(r) for r in rows if r["id"] == allocation_id)


async def change_allocation_status(
    conn: AsyncConnection[Row], allocation_id: uuid.UUID, status: str, note: str | None
) -> AllocationView:
    if status == "rejected" and note is None:
        raise ValidationFailed(details=[{"field": "note", "reason": "REQUIRED"}])
    with domain_errors():
        updated = await repo.set_allocation_status(conn, allocation_id, status, note)
    if updated is None:
        raise NotFound()
    rows = await repo.list_allocations(conn, agreement_id=updated["sponsorship_id"], status=None)
    return next(AllocationView.model_validate(r) for r in rows if r["id"] == allocation_id)


async def create_impact_report(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    agreement_id: uuid.UUID,
    body: ImpactReportCreate,
) -> ImpactReportView:
    if body.period_end < body.period_start:
        raise ValidationFailed(details=[{"field": "period_end", "reason": "OUT_OF_RANGE"}])
    if await repo.get_agreement(conn, agreement_id) is None:
        raise NotFound()
    with domain_errors():
        report_id = await repo.insert_impact_report(
            conn,
            agreement_id,
            period_start=body.period_start,
            period_end=body.period_end,
            title=body.title,
            narrative=body.narrative,
        )
    await record_success(
        conn,
        services,
        request,
        actor,
        action="sponsorship.impact_report.create",
        resource_type="impact_report",
        resource_id=report_id,
    )
    rows = await repo.list_impact_reports(conn, agreement_id=agreement_id, published_only=False)
    return next(ImpactReportView.model_validate(r) for r in rows if r["id"] == report_id)


async def change_impact_report_status(
    conn: AsyncConnection[Row], report_id: uuid.UUID, status: str
) -> ImpactReportView:
    with domain_errors():
        updated = await repo.set_impact_report_status(conn, report_id, status)
    if updated is None:
        raise NotFound()
    rows = await repo.list_impact_reports(conn, agreement_id=None, published_only=False)
    return next(ImpactReportView.model_validate(r) for r in rows if r["id"] == report_id)


# --- sponsor portal (own organization) ----------------------------------------


async def own_profile(conn: AsyncConnection[Row], actor: Actor) -> OwnSponsorView:
    return OwnSponsorView.model_validate(await _own_sponsor(conn, actor))


async def update_own_profile(
    conn: AsyncConnection[Row],
    services: Services,
    request: Request,
    actor: Actor,
    values: dict[str, object],
) -> OwnSponsorView:
    sponsor = await _own_sponsor(conn, actor)
    if values.get("public_acknowledgement") and not values.get("public_name"):
        raise ValidationFailed(details=[{"field": "public_name", "reason": "REQUIRED"}])
    with domain_errors():
        await repo.update_own_sponsor(conn, sponsor["id"], values)
    await record_success(
        conn,
        services,
        request,
        actor,
        action="sponsorship.sponsor.profile_update",
        resource_type="sponsor",
        resource_id=sponsor["id"],
        metadata={"public_acknowledgement": bool(values.get("public_acknowledgement"))},
    )
    return OwnSponsorView.model_validate(await _own_sponsor(conn, actor))


async def own_agreements(conn: AsyncConnection[Row], actor: Actor) -> list[SponsorAgreementView]:
    sponsor = await _own_sponsor(conn, actor)
    rows = await repo.list_agreements(conn, status=None, sponsor_id=sponsor["id"])
    return [sponsor_agreement_view(r) for r in rows if r["status"] != "draft"]


async def own_agreement_detail(
    conn: AsyncConnection[Row], actor: Actor, agreement_id: uuid.UUID
) -> SponsorAgreementDetail:
    sponsor = await _own_sponsor(conn, actor)
    row = await repo.get_agreement(conn, agreement_id)
    if row is None or row["sponsor_id"] != sponsor["id"] or row["status"] == "draft":
        raise NotFound()
    allocations = await repo.own_allocations(conn, agreement_id)
    reports = await repo.list_impact_reports(conn, agreement_id=agreement_id, published_only=True)
    return SponsorAgreementDetail(
        agreement=sponsor_agreement_view(row),
        allocations=[SponsorAllocationView.model_validate(a) for a in allocations],
        impact_reports=[ImpactReportView.model_validate(r) for r in reports],
    )


async def own_impact_reports(conn: AsyncConnection[Row], actor: Actor) -> list[ImpactReportView]:
    sponsor = await _own_sponsor(conn, actor)
    agreements = await repo.list_agreements(conn, status=None, sponsor_id=sponsor["id"])
    own_ids = {a["id"] for a in agreements}
    rows = await repo.list_impact_reports(conn, agreement_id=None, published_only=True)
    return [ImpactReportView.model_validate(r) for r in rows if r["sponsorship_id"] in own_ids]


async def own_summary(conn: AsyncConnection[Row], actor: Actor) -> SponsorSummary:
    sponsor = await _own_sponsor(conn, actor)
    agreements = [
        a
        for a in await repo.list_agreements(conn, status=None, sponsor_id=sponsor["id"])
        if a["status"] != "draft"
    ]
    reach = await repo.own_reach(conn, sponsor["id"])
    reports = await own_impact_reports(conn, actor)
    zero = Decimal("0")
    return SponsorSummary(
        sponsor=OwnSponsorView.model_validate(sponsor),
        active_agreements=sum(1 for a in agreements if a["status"] == "active"),
        committed_amount=sum((a["committed_amount"] for a in agreements), zero),
        funded_amount=sum((a["funded_amount"] for a in agreements), zero),
        allocated_amount=sum((a["allocated_amount"] for a in agreements), zero),
        mosques_reached=reach["mosques_reached"],
        services_active=reach["services_active"],
        published_reports=len(reports),
    )
