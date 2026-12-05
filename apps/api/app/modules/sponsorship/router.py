"""Sponsorship endpoints (API_CONTRACTS §9.1).

* ``/public/sponsors``: consented, verified sponsor acknowledgements.
* ``/sponsor/*``: the signed-in applicant and the sponsor organization portal.
* ``/admin/sponsorship/*``: platform sponsorship operators (RBAC §2).
"""

from __future__ import annotations

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, status

from app.core.envelope import Envelope, envelope
from app.core.idempotency import IdempotencyKey, run_idempotent
from app.core.rate_limit import SPONSOR_APPLICATION_PER_ACTOR
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import (
    ActorDep,
    ServicesDep,
    require_permission,
    require_recent_mfa,
)
from app.modules.sponsorship import repository as repo
from app.modules.sponsorship import service
from app.modules.sponsorship.schemas import (
    AgreementClose,
    AgreementCreate,
    AgreementDetail,
    AgreementStatus,
    AgreementUpdate,
    AgreementView,
    AllocationCreate,
    AllocationDecision,
    AllocationStatus,
    AllocationView,
    ApplicationCreate,
    ApplicationStatus,
    ApplicationView,
    DecisionNote,
    ImpactReportCreate,
    ImpactReportView,
    OpportunityView,
    OwnSponsorView,
    PublicSponsorView,
    RequiredNote,
    SponsorAgreementDetail,
    SponsorAgreementView,
    SponsorProfileUpdate,
    SponsorSummary,
    SponsorVerification,
    SponsorView,
    VerificationStatus,
)

public_router = APIRouter(prefix="/public/sponsors", tags=["sponsorship"])
sponsor_router = APIRouter(prefix="/sponsor", tags=["sponsorship"])
admin_router = APIRouter(prefix="/admin/sponsorship", tags=["sponsorship"])

ApplicationReviewer = Annotated[
    Actor, Depends(require_permission("sponsorship.application.review"))
]
SponsorReader = Annotated[Actor, Depends(require_permission("sponsorship.sponsor.read"))]
SponsorVerifier = Annotated[Actor, Depends(require_permission("sponsorship.sponsor.verify"))]
AgreementReader = Annotated[Actor, Depends(require_permission("sponsorship.agreement.read"))]
AgreementManager = Annotated[Actor, Depends(require_permission("sponsorship.agreement.manage"))]
AgreementActivator = Annotated[Actor, Depends(require_permission("sponsorship.agreement.activate"))]
AllocationProposer = Annotated[Actor, Depends(require_permission("sponsorship.allocation.create"))]
AllocationApprover = Annotated[Actor, Depends(require_permission("sponsorship.allocation.approve"))]
ImpactPublisher = Annotated[Actor, Depends(require_permission("sponsorship.impact.publish"))]


# --- public -----------------------------------------------------------------


@public_router.get("")
async def list_public_sponsors(services: ServicesDep) -> Envelope[list[PublicSponsorView]]:
    async with services.db.transaction() as conn:
        rows = await repo.list_public_sponsors(conn)
    return envelope([PublicSponsorView.model_validate(r) for r in rows])


# --- applicant and sponsor portal --------------------------------------------


@sponsor_router.post("/applications", status_code=status.HTTP_201_CREATED)
async def submit_application(
    body: ApplicationCreate,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
    idempotency_key: IdempotencyKey,
) -> Envelope[ApplicationView]:
    await services.limiter.hit(SPONSOR_APPLICATION_PER_ACTOR, str(actor.profile_id))
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST /sponsor/applications",
            key=idempotency_key,
            body=body,
            model=ApplicationView,
            command=lambda: service.submit_application(conn, services, request, actor, body),
        )
    return envelope(result)


@sponsor_router.get("/applications")
async def list_own_applications(
    services: ServicesDep, actor: ActorDep
) -> Envelope[list[ApplicationView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_own_applications(conn, actor.profile_id)
    return envelope([service.application_view(r) for r in rows])


@sponsor_router.post("/applications/{application_id}/withdraw")
async def withdraw_application(
    application_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[ApplicationView]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.withdraw_application(conn, actor, application_id))


@sponsor_router.get("/summary")
async def own_summary(services: ServicesDep, actor: ActorDep) -> Envelope[SponsorSummary]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.own_summary(conn, actor))


@sponsor_router.get("/organization")
async def own_organization(services: ServicesDep, actor: ActorDep) -> Envelope[OwnSponsorView]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.own_profile(conn, actor))


@sponsor_router.put("/organization")
async def update_own_organization(
    body: SponsorProfileUpdate, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[OwnSponsorView]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.update_own_profile(
                conn, services, request, actor, body.model_dump(mode="python")
            )
        )


@sponsor_router.get("/agreements")
async def own_agreements(
    services: ServicesDep, actor: ActorDep
) -> Envelope[list[SponsorAgreementView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.own_agreements(conn, actor))


@sponsor_router.get("/agreements/{agreement_id}")
async def own_agreement(
    agreement_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[SponsorAgreementDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.own_agreement_detail(conn, actor, agreement_id))


@sponsor_router.get("/impact-reports")
async def own_impact_reports(
    services: ServicesDep, actor: ActorDep
) -> Envelope[list[ImpactReportView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.own_impact_reports(conn, actor))


# --- platform operators ------------------------------------------------------


@admin_router.get("/applications")
async def list_applications(
    services: ServicesDep,
    actor: ApplicationReviewer,
    status_filter: Annotated[ApplicationStatus | None, Query(alias="status")] = None,
) -> Envelope[list[ApplicationView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_applications(conn, status_filter)
    return envelope([service.application_view(r) for r in rows])


@admin_router.post("/applications/{application_id}/{decision}")
async def decide_application(
    application_id: uuid.UUID,
    decision: Literal["review", "accept", "reject"],
    body: DecisionNote,
    request: Request,
    services: ServicesDep,
    actor: ApplicationReviewer,
) -> Envelope[ApplicationView]:
    target = {"review": "under_review", "accept": "accepted", "reject": "rejected"}[decision]
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.review_application(
                conn, services, request, actor, application_id, target, body.note
            )
        )


@admin_router.get("/sponsors")
async def list_sponsors(
    services: ServicesDep,
    actor: SponsorReader,
    status_filter: Annotated[VerificationStatus | None, Query(alias="status")] = None,
) -> Envelope[list[SponsorView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_sponsors(conn, status_filter)
    return envelope([SponsorView.model_validate(r) for r in rows])


@admin_router.post("/sponsors/{sponsor_id}/verification")
async def verify_sponsor(
    sponsor_id: uuid.UUID, body: SponsorVerification, services: ServicesDep, actor: SponsorVerifier
) -> Envelope[SponsorView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.verify_sponsor(
                conn, sponsor_id, body.decision, body.risk_status, body.reason
            )
        )


@admin_router.get("/opportunities")
async def list_opportunities(
    services: ServicesDep, actor: AgreementReader
) -> Envelope[list[OpportunityView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.opportunities(conn)
    return envelope([OpportunityView.model_validate(r) for r in rows])


@admin_router.get("/agreements")
async def list_agreements(
    services: ServicesDep,
    actor: AgreementReader,
    status_filter: Annotated[AgreementStatus | None, Query(alias="status")] = None,
    sponsor_id: uuid.UUID | None = None,
) -> Envelope[list[AgreementView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_agreements(conn, status=status_filter, sponsor_id=sponsor_id)
    return envelope([service.agreement_view(r) for r in rows])


@admin_router.post("/agreements", status_code=status.HTTP_201_CREATED)
async def create_agreement(
    body: AgreementCreate,
    request: Request,
    services: ServicesDep,
    actor: AgreementManager,
    idempotency_key: IdempotencyKey,
) -> Envelope[AgreementView]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST /admin/sponsorship/agreements",
            key=idempotency_key,
            body=body,
            model=AgreementView,
            command=lambda: service.create_agreement(conn, services, request, actor, body),
        )
    return envelope(result)


@admin_router.get("/agreements/{agreement_id}")
async def get_agreement(
    agreement_id: uuid.UUID, services: ServicesDep, actor: AgreementReader
) -> Envelope[AgreementDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.agreement_detail(conn, agreement_id))


@admin_router.put("/agreements/{agreement_id}")
async def update_agreement(
    agreement_id: uuid.UUID,
    body: AgreementUpdate,
    request: Request,
    services: ServicesDep,
    actor: AgreementManager,
) -> Envelope[AgreementView]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.update_agreement(conn, services, request, actor, agreement_id, body)
        )


@admin_router.post("/agreements/{agreement_id}/activate")
async def activate_agreement(
    agreement_id: uuid.UUID, services: ServicesDep, actor: AgreementActivator
) -> Envelope[AgreementView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.change_agreement_status(conn, agreement_id, "active", None))


@admin_router.post("/agreements/{agreement_id}/close")
async def close_agreement(
    agreement_id: uuid.UUID, body: AgreementClose, services: ServicesDep, actor: AgreementActivator
) -> Envelope[AgreementView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.change_agreement_status(conn, agreement_id, body.outcome, body.reason)
        )


@admin_router.get("/allocations")
async def list_allocations(
    services: ServicesDep,
    actor: AgreementReader,
    status_filter: Annotated[AllocationStatus | None, Query(alias="status")] = None,
) -> Envelope[list[AllocationView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_allocations(conn, agreement_id=None, status=status_filter)
    return envelope([AllocationView.model_validate(r) for r in rows])


@admin_router.post("/agreements/{agreement_id}/allocations", status_code=status.HTTP_201_CREATED)
async def propose_allocation(
    agreement_id: uuid.UUID,
    body: AllocationCreate,
    request: Request,
    services: ServicesDep,
    actor: AllocationProposer,
    idempotency_key: IdempotencyKey,
) -> Envelope[AllocationView]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint=f"POST /admin/sponsorship/agreements/{agreement_id}/allocations",
            key=idempotency_key,
            body=body,
            model=AllocationView,
            command=lambda: service.propose_allocation(
                conn, services, request, actor, agreement_id, body
            ),
        )
    return envelope(result)


@admin_router.post("/allocations/{allocation_id}/decision")
async def decide_allocation(
    allocation_id: uuid.UUID,
    body: AllocationDecision,
    services: ServicesDep,
    actor: AllocationApprover,
) -> Envelope[AllocationView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.change_allocation_status(conn, allocation_id, body.decision, body.note)
        )


@admin_router.post("/allocations/{allocation_id}/release")
async def release_allocation(
    allocation_id: uuid.UUID, body: RequiredNote, services: ServicesDep, actor: AllocationApprover
) -> Envelope[AllocationView]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.change_allocation_status(conn, allocation_id, "released", body.note)
        )


@admin_router.post("/agreements/{agreement_id}/impact-reports", status_code=status.HTTP_201_CREATED)
async def create_impact_report(
    agreement_id: uuid.UUID,
    body: ImpactReportCreate,
    request: Request,
    services: ServicesDep,
    actor: ImpactPublisher,
) -> Envelope[ImpactReportView]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(
            await service.create_impact_report(conn, services, request, actor, agreement_id, body)
        )


@admin_router.post("/impact-reports/{report_id}/{action}")
async def change_impact_report(
    report_id: uuid.UUID,
    action: Literal["publish", "withdraw"],
    services: ServicesDep,
    actor: ImpactPublisher,
) -> Envelope[ImpactReportView]:
    target = "published" if action == "publish" else "withdrawn"
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await service.change_impact_report_status(conn, report_id, target))
