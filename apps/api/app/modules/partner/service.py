"""ISP registry read use-cases."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.errors import Conflict, NotFound
from app.modules.partner import repository
from app.modules.partner.schemas import (
    IspJobView,
    PartnerApplicationCreate,
    PartnerApplicationReceipt,
    PartnerDecisionResult,
    PartnerDocumentView,
    PartnerRegistryItem,
    ProviderCandidateView,
)


async def review_queue(
    conn: AsyncConnection[Row], *, status: str | None, limit: int
) -> list[PartnerRegistryItem]:
    rows = await repository.list_applications(conn, status=status, limit=limit)
    return [PartnerRegistryItem.model_validate(row) for row in rows]


async def registry(
    conn: AsyncConnection[Row], *, query: str | None, limit: int
) -> list[PartnerRegistryItem]:
    rows = await repository.list_partners(conn, query=query, limit=limit)
    return [PartnerRegistryItem.model_validate(row) for row in rows]


async def partner_detail(
    conn: AsyncConnection[Row], partner_id: uuid.UUID
) -> PartnerRegistryItem:
    row = await repository.get_partner(conn, partner_id)
    if row is None:
        raise NotFound()
    return PartnerRegistryItem.model_validate(row)


async def decide_application(
    conn: AsyncConnection[Row],
    *,
    partner_id: uuid.UUID,
    actor_id: uuid.UUID,
    approve: bool,
    reason_code: str,
    reason: str | None,
) -> PartnerDecisionResult:
    partner = await repository.lock_partner_for_decision(conn, partner_id)
    if partner is None:
        raise NotFound()
    if partner["created_by"] == actor_id:
        raise Conflict(
            "The application creator cannot approve or reject their own ISP application.",
            code="DUAL_CONTROL_REQUIRED",
        )
    if partner["application_status"] != "under_review":
        raise Conflict(
            "Only applications under review can be approved or rejected.",
            code="INVALID_STATE_TRANSITION",
        )
    if approve:
        documents = await repository.document_review_summary(conn, partner_id)
        if (
            documents["total"] == 0
            or documents["unresolved"] != 0
            or documents["required_approved"] < 3
        ):
            raise Conflict(
                "All submitted partner documents must be reviewed and clean before approval.",
                code="PARTNER_DOCUMENTS_INCOMPLETE",
            )
    row = await repository.set_partner_decision(
        conn,
        partner_id=partner_id,
        status="approved" if approve else "rejected",
        reason_code=reason_code,
        reason=reason,
        partner_code=f"ISP-{partner_id.hex[:12].upper()}" if approve else None,
    )
    return PartnerDecisionResult.model_validate(row)



async def partner_documents(
    conn: AsyncConnection[Row], partner_id: uuid.UUID
) -> list[PartnerDocumentView]:
    rows = await repository.list_partner_documents(conn, partner_id)
    return [PartnerDocumentView.model_validate(row) for row in rows]


async def review_document(
    conn: AsyncConnection[Row],
    *,
    partner_id: uuid.UUID,
    document_id: uuid.UUID,
    actor_id: uuid.UUID,
    decision: str,
    reason: str,
) -> PartnerDocumentView:
    document = await repository.lock_partner_document(conn, partner_id, document_id)
    if document is None:
        raise NotFound()
    if document["uploaded_by"] == actor_id:
        raise Conflict(
            "A document uploader cannot review their own document.",
            code="DUAL_CONTROL_REQUIRED",
        )
    if document["review_status"] != "pending":
        raise Conflict("Only pending documents can be reviewed.", code="INVALID_STATE_TRANSITION")
    if decision == "approved" and document["scan_status"] != "clean":
        raise Conflict(
            "A document can be approved only after a clean malware scan.",
            code="DOCUMENT_SCAN_REQUIRED",
        )
    row = await repository.review_partner_document(
        conn,
        document_id=document_id,
        decision=decision,
        reason=reason,
        actor_id=actor_id,
    )
    if decision in ("rejected", "expired"):
        await repository.mark_application_changes_required(
            conn,
            partner_id=partner_id,
            reason_code="DOCUMENT_" + decision.upper(),
            reason=reason,
        )
    return PartnerDocumentView.model_validate(row)



async def submit_application(
    conn: AsyncConnection[Row], *, actor_id: uuid.UUID, body: PartnerApplicationCreate
) -> PartnerApplicationReceipt:
    row = await repository.create_application(
        conn,
        actor_id=actor_id,
        legal_name=body.legal_name,
        display_name=body.display_name,
        registration_number=body.registration_number,
        license_reference=body.license_reference,
        primary_contact=body.primary_contact,
        support_contact=body.support_contact,
    )
    return PartnerApplicationReceipt.model_validate(row)


async def own_applications(
    conn: AsyncConnection[Row], actor_id: uuid.UUID
) -> list[PartnerApplicationReceipt]:
    rows = await repository.list_own_applications(conn, actor_id)
    return [PartnerApplicationReceipt.model_validate(row) for row in rows]


async def submit_application_for_review(
    conn: AsyncConnection[Row], *, partner_id: uuid.UUID, actor_id: uuid.UUID
) -> PartnerDecisionResult:
    row = await repository.submit_application_for_review(
        conn, partner_id=partner_id, actor_id=actor_id
    )
    return PartnerDecisionResult.model_validate(row)


async def start_application_review(
    conn: AsyncConnection[Row], *, partner_id: uuid.UUID
) -> PartnerDecisionResult:
    row = await repository.start_application_review(
        conn, partner_id=partner_id
    )
    return PartnerDecisionResult.model_validate(row)



async def provider_candidates(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID
) -> list[ProviderCandidateView]:
    rows = await repository.list_provider_candidates(conn, campaign_id)
    result: list[ProviderCandidateView] = []
    for row in rows:
        blockers: list[str] = []
        if row["campaign_status"] not in ("target_reached", "isp_validation"):
            blockers.append("CAMPAIGN_NOT_READY")
        if row["package_id"] is None:
            blockers.append("VERIFIED_PACKAGE_MISSING")
        if row["contract_id"] is None:
            blockers.append("ACTIVE_CONTRACT_MISSING")
        if not row["sla_reference_available"]:
            blockers.append("SLA_CONTRACT_REFERENCE_MISSING")
        if row["capacity_record_id"] is None or not row["capacity_evidence_available"]:
            blockers.append("VERIFIED_CAPACITY_EVIDENCE_MISSING")
        elif (
            row["max_concurrent_installations"] is None
            or row["max_concurrent_installations"] - row["active_installation_jobs"] <= 0
        ):
            blockers.append("INSTALLATION_CAPACITY_EXHAUSTED")
        if row["sla_metric_id"] is None or not row["sla_evidence_available"]:
            blockers.append("VERIFIED_SLA_METRICS_MISSING")
        if (
            row["minimum_uptime_percentage"] is None
            or row["max_response_time_p95_minutes"] is None
            or row["max_restoration_time_p95_minutes"] is None
            or row["minimum_jobs_within_sla_percentage"] is None
        ):
            blockers.append("CONTRACT_SLA_THRESHOLDS_MISSING")
        elif row["sla_metric_id"] is not None and (
            row["uptime_percentage"] < row["minimum_uptime_percentage"]
            or row["response_time_p95_minutes"] > row["max_response_time_p95_minutes"]
            or row["restoration_time_p95_minutes"] > row["max_restoration_time_p95_minutes"]
            or row["jobs_within_sla_percentage"] is None
            or row["jobs_within_sla_percentage"] < row["minimum_jobs_within_sla_percentage"]
        ):
            blockers.append("SLA_BELOW_CONTRACT")
        if row["conflict_disclosure_status"] is None:
            blockers.append("CONFLICT_DISCLOSURE_MISSING")
        elif row["conflict_disclosure_status"] == "pending":
            blockers.append("CONFLICT_REVIEW_PENDING")
        elif row["conflict_disclosure_status"] == "conflict_found":
            blockers.append("CONFLICT_OF_INTEREST_FOUND")
        elif row["conflict_disclosure_status"] == "recused":
            blockers.append("PROVIDER_RECUSED")
        if (
            row["conflict_disclosure_valid_until"] is not None
            and row["conflict_disclosure_valid_until"] < date.today()
        ):
            blockers.append("CONFLICT_DISCLOSURE_EXPIRED")
        result.append(
            ProviderCandidateView.model_validate(
                {
                    **row,
                    "selection_eligible": not blockers,
                    "blockers": blockers,
                }
            )
        )
    return result

async def isp_jobs(
    conn: AsyncConnection[Row], *, limit: int = 100
) -> list[IspJobView]:
    rows = await repository.list_isp_jobs(conn, limit=limit)
    return [IspJobView.model_validate(row) for row in rows]


async def isp_job(
    conn: AsyncConnection[Row], job_id: uuid.UUID
) -> IspJobView:
    row = await repository.get_isp_job(conn, job_id)
    if row is None:
        raise NotFound()
    return IspJobView.model_validate(row)


async def change_isp_job(
    conn: AsyncConnection[Row],
    *,
    job_id: uuid.UUID,
    target_status: str,
    reason_code: str,
    scheduled_at: datetime | None = None,
) -> IspJobView:
    job = await repository.lock_isp_job(conn, job_id)
    if job is None:
        raise NotFound()
    allowed_from = {
        "accepted": {"assigned"},
        "declined": {"assigned"},
        "scheduled": {"accepted"},
        "in_progress": {"accepted", "scheduled", "returned"},
    }
    if job["status"] not in allowed_from.get(target_status, set()):
        raise Conflict(
            "The requested job transition is not allowed from its current status.",
            code="INVALID_STATE_TRANSITION",
        )
    row = await repository.update_isp_job(
        conn,
        job_id=job_id,
        status=target_status,
        reason_code=reason_code,
        scheduled_at=scheduled_at,
    )
    return IspJobView.model_validate(row)
