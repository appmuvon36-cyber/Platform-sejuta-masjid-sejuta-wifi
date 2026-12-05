"""ISP registry and application decision endpoints (API_CONTRACTS §6)."""

from __future__ import annotations

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, status

from app.core.envelope import Envelope, envelope
from app.core.idempotency import IdempotencyKey, run_idempotent
from app.core.rate_limit import UPLOAD_PER_ACTOR
from app.core.storage import ISP_DOCUMENT_QUARANTINE_BUCKET
from app.core.uploads import clean_filename, read_upload
from app.modules.audit.service import record_success
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import (
    ActorDep,
    ServicesDep,
    ensure_permission,
    require_permission,
    require_recent_mfa,
)
from app.modules.partner import service
from app.modules.partner import repository as partner_repository
from app.modules.partner.schemas import (
    IspJobDecline,
    IspJobSchedule,
    IspJobStatusChange,
    IspJobView,
    PartnerApplicationCreate,
    PartnerApplicationReceipt,
    PartnerDecision,
    PartnerDecisionResult,
    PartnerDocumentDownloadLink,
    PartnerDocumentReview,
    PartnerDocumentView,
    PartnerRegistryItem,
    PartnerRejection,
    ProviderCandidateView,
)

router = APIRouter(prefix="/admin/isp", tags=["isp-registry"])

ApplicationReviewer = Annotated[Actor, Depends(require_permission("isp_partner.review"))]
PartnerApprover = Annotated[Actor, Depends(require_permission("isp_partner.approve"))]
PartnerReader = Annotated[Actor, Depends(require_permission("isp_partner.read"))]
ApplicationFilter = Literal[
    "submitted",
    "under_review",
    "changes_required",
    "approved",
    "rejected",
    "suspended",
    "terminated",
]


@router.get("/applications")
async def list_isp_applications(
    services: ServicesDep,
    actor: ApplicationReviewer,
    status_filter: Annotated[ApplicationFilter | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Envelope[list[PartnerRegistryItem]]:
    async with services.db.transaction(actor.token.claims) as conn:
        items = await service.review_queue(conn, status=status_filter, limit=limit)
    return envelope(items)


@router.get("/partners")
async def list_isp_partners(
    services: ServicesDep,
    actor: PartnerReader,
    q: Annotated[str | None, Query(min_length=2, max_length=100)] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Envelope[list[PartnerRegistryItem]]:
    async with services.db.transaction(actor.token.claims) as conn:
        items = await service.registry(conn, query=q, limit=limit)
    return envelope(items)


@router.get("/partners/{partner_id}")
async def get_isp_partner(
    partner_id: uuid.UUID, services: ServicesDep, actor: PartnerReader
) -> Envelope[PartnerRegistryItem]:
    async with services.db.transaction(actor.token.claims) as conn:
        item = await service.partner_detail(conn, partner_id)
    return envelope(item)


@router.post("/applications/{application_id}/approve")
async def approve_isp_application(
    application_id: uuid.UUID,
    body: PartnerDecision,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: PartnerApprover,
) -> Envelope[PartnerDecisionResult]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/admin/isp/applications/{application_id}/approve",
            key=idempotency_key,
            body=body,
            model=PartnerDecisionResult,
            command=lambda: service.decide_application(
                conn,
                partner_id=application_id,
                actor_id=actor.profile_id,
                approve=True,
                reason_code="APPROVED",
                reason=body.reason,
            ),
        )
    return envelope(result)


@router.post("/applications/{application_id}/reject")
async def reject_isp_application(
    application_id: uuid.UUID,
    body: PartnerRejection,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: PartnerApprover,
) -> Envelope[PartnerDecisionResult]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/admin/isp/applications/{application_id}/reject",
            key=idempotency_key,
            body=body,
            model=PartnerDecisionResult,
            command=lambda: service.decide_application(
                conn,
                partner_id=application_id,
                actor_id=actor.profile_id,
                approve=False,
                reason_code=body.reason_code,
                reason=body.reason,
            ),
        )
    return envelope(result)


DocumentType = Literal[
    "deed_of_establishment",
    "business_license",
    "telecom_license",
    "tax_registration",
    "director_identity",
    "data_processing_agreement",
    "sla_document",
    "other",
]


@router.get("/partners/{partner_id}/documents")
async def list_isp_documents(
    partner_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[list[PartnerDocumentView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        partner = await partner_repository.get_partner_scope(conn, partner_id)
        if partner is None:
            from app.core.errors import NotFound

            raise NotFound()
    if actor.has_permission("isp_partner.document.review"):
        require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    else:
        await ensure_permission(
            services,
            request,
            actor,
            "isp_application.manage_own",
            organization_id=partner["organization_id"],
        )
    async with services.db.transaction(actor.token.claims) as conn:
        documents = await service.partner_documents(conn, partner_id)
    return envelope(documents)


@router.post(
    "/partners/{partner_id}/documents",
    status_code=status.HTTP_201_CREATED,
)
async def upload_isp_document(
    partner_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
    document_type: DocumentType,
    filename: Annotated[str, Query(min_length=1, max_length=255)],
) -> Envelope[PartnerDocumentView]:
    async with services.db.transaction(actor.token.claims) as conn:
        partner = await partner_repository.get_partner_scope(conn, partner_id)
    if partner is None:
        from app.core.errors import NotFound

        raise NotFound()
    await ensure_permission(
        services,
        request,
        actor,
        "isp_application.manage_own",
        organization_id=partner["organization_id"],
    )
    if partner["application_status"] not in ("draft", "changes_required"):
        from app.core.errors import Conflict

        raise Conflict(
            "Documents can be uploaded only while the application is draft or changes required.",
            code="INVALID_STATE_TRANSITION",
        )
    await services.limiter.hit(UPLOAD_PER_ACTOR, str(actor.profile_id))
    original = clean_filename(filename)
    upload = await read_upload(
        request,
        frozenset({"application/pdf", "image/jpeg", "image/png"}),
        min(services.settings.max_upload_bytes, 20_971_520),
    )
    object_path = f"quarantine/isp/{partner_id}/{uuid.uuid4()}.{upload.extension}"
    await services.storage.upload(
        ISP_DOCUMENT_QUARANTINE_BUCKET,
        object_path,
        upload.data,
        upload.mime_type,
        cache_control="max-age=0",
    )
    try:
        async with services.db.transaction(actor.token.claims) as conn:
            row = await partner_repository.insert_partner_document(
                conn,
                partner_id=partner_id,
                document_type=document_type,
                bucket=ISP_DOCUMENT_QUARANTINE_BUCKET,
                path=object_path,
                filename=original,
                mime_type=upload.mime_type,
                size=upload.size,
                checksum=upload.sha256,
                actor_id=actor.profile_id,
            )
            await record_success(
                conn,
                services,
                request,
                actor,
                action="isp_partner.document.upload",
                resource_type="isp_partner_document",
                resource_id=row["id"],
                metadata={"document_type": document_type, "sha256": upload.sha256},
            )
    except BaseException:
        await services.storage.delete(ISP_DOCUMENT_QUARANTINE_BUCKET, object_path)
        raise
    return envelope(PartnerDocumentView.model_validate(row))


@router.post(
    "/partners/{partner_id}/documents/{document_id}/review",
)
async def review_isp_document(
    partner_id: uuid.UUID,
    document_id: uuid.UUID,
    body: PartnerDocumentReview,
    request: Request,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: Annotated[Actor, Depends(require_permission("isp_partner.document.review"))],
) -> Envelope[PartnerDocumentView]:
    require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/admin/isp/partners/{partner_id}/documents/{document_id}/review",
            key=idempotency_key,
            body=body,
            model=PartnerDocumentView,
            command=lambda: service.review_document(
                conn,
                partner_id=partner_id,
                document_id=document_id,
                actor_id=actor.profile_id,
                decision=body.decision,
                reason=body.reason,
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_partner.document.review",
            resource_type="isp_partner_document",
            resource_id=document_id,
            metadata={"decision": body.decision},
        )
    return envelope(result)


applicant_router = APIRouter(prefix="/isp", tags=["isp-onboarding"])


@applicant_router.post("/applications", status_code=status.HTTP_201_CREATED)
async def submit_isp_application(
    body: PartnerApplicationCreate,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: ActorDep,
    request: Request,
) -> Envelope[PartnerApplicationReceipt]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/isp/applications",
            key=idempotency_key,
            body=body,
            model=PartnerApplicationReceipt,
            command=lambda: service.submit_application(
                conn,
                actor_id=actor.profile_id,
                body=body,
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_application.submit",
            resource_type="isp_partner",
            resource_id=result.id,
        )
    return envelope(result)


@applicant_router.get("/applications")
async def list_my_isp_applications(
    services: ServicesDep, actor: ActorDep
) -> Envelope[list[PartnerApplicationReceipt]]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await service.own_applications(conn, actor.profile_id)
    return envelope(result)


@applicant_router.post("/applications/{application_id}/submit")
async def submit_own_isp_application(
    application_id: uuid.UUID,
    request: Request,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[PartnerDecisionResult]:
    async with services.db.transaction(actor.token.claims) as conn:
        partner = await partner_repository.get_partner_scope(conn, application_id)
    if partner is None:
        from app.core.errors import NotFound

        raise NotFound()
    await ensure_permission(
        services,
        request,
        actor,
        "isp_application.manage_own",
        organization_id=partner["organization_id"],
    )
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/isp/applications/{application_id}/submit",
            key=idempotency_key,
            body={},
            model=PartnerDecisionResult,
            command=lambda: service.submit_application_for_review(
                conn, partner_id=application_id, actor_id=actor.profile_id
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_application.submit_for_review",
            resource_type="isp_partner",
            resource_id=application_id,
        )
    return envelope(result)


@router.post("/applications/{application_id}/start-review")
async def start_isp_application_review(
    application_id: uuid.UUID,
    request: Request,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: ApplicationReviewer,
) -> Envelope[PartnerDecisionResult]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/admin/isp/applications/{application_id}/start-review",
            key=idempotency_key,
            body={},
            model=PartnerDecisionResult,
            command=lambda: service.start_application_review(
                conn,
                partner_id=application_id,
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_application.review_started",
            resource_type="isp_partner",
            resource_id=application_id,
        )
    return envelope(result)


@router.post("/partners/{partner_id}/documents/{document_id}/download")
async def download_isp_document(
    partner_id: uuid.UUID,
    document_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[PartnerDocumentDownloadLink]:
    async with services.db.transaction(actor.token.claims) as conn:
        partner = await partner_repository.get_partner_scope(conn, partner_id)
        if partner is None:
            from app.core.errors import NotFound

            raise NotFound()
        document = await partner_repository.get_partner_document_storage(
            conn, partner_id, document_id
        )
    if document is None:
        from app.core.errors import NotFound

        raise NotFound()
    if actor.has_permission("isp_partner.document.review"):
        require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    else:
        await ensure_permission(
            services,
            request,
            actor,
            "isp_application.manage_own",
            organization_id=partner["organization_id"],
        )
    if document["scan_status"] != "clean" or document["storage_bucket"] != "isp-documents":
        from app.core.errors import Conflict

        raise Conflict(
            "The document is not available until malware scanning is complete.",
            code="DOCUMENT_SCAN_REQUIRED",
        )
    signed = await services.storage.signed_url(
        document["storage_bucket"], document["storage_object_path"], expires_in=120
    )
    async with services.db.transaction(actor.token.claims) as conn:
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_partner.document.download",
            resource_type="isp_partner_document",
            resource_id=document_id,
        )
    return envelope(PartnerDocumentDownloadLink(url=signed.url, expires_at=signed.expires_at))


allocation_router = APIRouter(prefix="/admin", tags=["provider-allocation"])


@allocation_router.get("/provider-candidates")
async def get_provider_candidates(
    campaign_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[list[ProviderCandidateView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        scope = await partner_repository.get_campaign_allocation_scope(conn, campaign_id)
    if scope is None:
        from app.core.errors import NotFound

        raise NotFound()
    await ensure_permission(
        services,
        request,
        actor,
        "job.assignment.create",
        region_id=scope["region_id"],
    )
    async with services.db.transaction(actor.token.claims) as conn:
        candidates = await service.provider_candidates(conn, campaign_id)
    return envelope(candidates)


isp_jobs_router = APIRouter(prefix="/isp/jobs", tags=["isp-assigned-jobs"])

IspJobReader = Annotated[Actor, Depends(require_permission("job.assigned.read"))]
IspJobExecutor = Annotated[Actor, Depends(require_permission("job.assigned.execute"))]


@isp_jobs_router.get("")
async def list_my_isp_jobs(
    services: ServicesDep,
    actor: IspJobReader,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Envelope[list[IspJobView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await service.isp_jobs(conn, limit=limit)
    return envelope(result)


@isp_jobs_router.get("/{job_id}")
async def get_my_isp_job(
    job_id: uuid.UUID,
    services: ServicesDep,
    actor: IspJobReader,
) -> Envelope[IspJobView]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await service.isp_job(conn, job_id)
    return envelope(result)


@isp_jobs_router.post("/{job_id}/accept")
async def accept_isp_job(
    job_id: uuid.UUID,
    request: Request,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: IspJobExecutor,
) -> Envelope[IspJobView]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/isp/jobs/{job_id}/accept",
            key=idempotency_key,
            body={},
            model=IspJobView,
            command=lambda: service.change_isp_job(
                conn, job_id=job_id, target_status="accepted", reason_code="ISP_ACCEPTED"
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_job.accept",
            resource_type="service_job",
            resource_id=job_id,
        )
    return envelope(result)


@isp_jobs_router.post("/{job_id}/decline")
async def decline_isp_job(
    job_id: uuid.UUID,
    body: IspJobDecline,
    request: Request,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: IspJobExecutor,
) -> Envelope[IspJobView]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/isp/jobs/{job_id}/decline",
            key=idempotency_key,
            body=body,
            model=IspJobView,
            command=lambda: service.change_isp_job(
                conn,
                job_id=job_id,
                target_status="declined",
                reason_code="ISP_DECLINED",
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_job.decline",
            resource_type="service_job",
            resource_id=job_id,
            metadata={"reason": body.reason},
        )
    return envelope(result)


@isp_jobs_router.post("/{job_id}/schedule")
async def schedule_isp_job(
    job_id: uuid.UUID,
    body: IspJobSchedule,
    request: Request,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: IspJobExecutor,
) -> Envelope[IspJobView]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/isp/jobs/{job_id}/schedule",
            key=idempotency_key,
            body=body,
            model=IspJobView,
            command=lambda: service.change_isp_job(
                conn,
                job_id=job_id,
                target_status="scheduled",
                reason_code="ISP_SCHEDULED",
                scheduled_at=body.scheduled_at,
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_job.schedule",
            resource_type="service_job",
            resource_id=job_id,
        )
    return envelope(result)


@isp_jobs_router.post("/{job_id}/status")
async def update_isp_job_status(
    job_id: uuid.UUID,
    body: IspJobStatusChange,
    request: Request,
    idempotency_key: IdempotencyKey,
    services: ServicesDep,
    actor: IspJobExecutor,
) -> Envelope[IspJobView]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await run_idempotent(
            conn,
            actor=actor,
            endpoint="POST:/api/v1/isp/jobs/{job_id}/status",
            key=idempotency_key,
            body=body,
            model=IspJobView,
            command=lambda: service.change_isp_job(
                conn,
                job_id=job_id,
                target_status=body.status,
                reason_code="ISP_IN_PROGRESS",
            ),
        )
        await record_success(
            conn,
            services,
            request,
            actor,
            action="isp_job.status_change",
            resource_type="service_job",
            resource_id=job_id,
            metadata={"status": body.status},
        )
    return envelope(result)
