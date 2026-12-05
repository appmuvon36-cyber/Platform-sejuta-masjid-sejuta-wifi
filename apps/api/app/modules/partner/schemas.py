"""Allow-listed ISP registry projections and decision commands (API_CONTRACTS §6)."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

ApplicationStatus = Literal[
    "draft",
    "submitted",
    "under_review",
    "changes_required",
    "approved",
    "rejected",
    "suspended",
    "terminated",
]
OperationalStatus = Literal["onboarding", "active", "paused", "suspended", "inactive"]
RiskTier = Literal["low", "medium", "high"]


class PartnerRegistryItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    organization_name: str
    application_status: ApplicationStatus
    operational_status: OperationalStatus
    partner_code: str | None
    license_reference: str | None
    primary_contact: str | None
    support_contact: str | None
    risk_tier: RiskTier | None
    submitted_at: datetime | None
    approval_at: datetime | None
    created_at: datetime
    updated_at: datetime


class PartnerDecision(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str | None = Field(default=None, max_length=2000)


class PartnerRejection(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str = Field(min_length=10, max_length=2000)
    reason_code: str = Field(min_length=3, max_length=64, pattern=r"^[A-Z][A-Z0-9_]*$")


class PartnerDecisionResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    application_status: ApplicationStatus
    operational_status: OperationalStatus
    approval_at: datetime | None
    updated_at: datetime


class PartnerDocumentView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    document_type: Literal[
        "deed_of_establishment",
        "business_license",
        "telecom_license",
        "tax_registration",
        "director_identity",
        "data_processing_agreement",
        "sla_document",
        "other",
    ]
    original_filename: str
    mime_type: Literal["application/pdf", "image/jpeg", "image/png"]
    file_size_bytes: int
    scan_status: Literal["pending", "clean", "infected", "failed"]
    review_status: Literal["pending", "approved", "rejected", "expired"]
    review_note: str | None
    reviewed_at: datetime | None
    valid_until: date | None
    created_at: datetime


class PartnerDocumentReview(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    decision: Literal["approved", "rejected", "expired"]
    reason: str = Field(min_length=5, max_length=2000)


class PartnerApplicationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    legal_name: str = Field(min_length=2, max_length=200)
    display_name: str = Field(min_length=2, max_length=200)
    registration_number: str = Field(min_length=3, max_length=100)
    license_reference: str = Field(min_length=3, max_length=120)
    primary_contact: str = Field(min_length=5, max_length=200)
    support_contact: str | None = Field(default=None, max_length=200)


class PartnerApplicationReceipt(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    organization_name: str
    application_status: ApplicationStatus
    operational_status: OperationalStatus
    created_at: datetime
    updated_at: datetime


class PartnerDocumentDownloadLink(BaseModel):
    url: str
    expires_at: datetime


class ProviderCandidateView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    partner_id: uuid.UUID
    partner_code: str
    organization_name: str
    campaign_status: str
    coverage_zone_id: uuid.UUID
    coverage_source: Literal["isp_declared", "platform_survey", "isp_api"]
    capacity_notes: str | None
    package_id: uuid.UUID | None
    package_code: str | None
    package_name: str | None
    download_speed_mbps: Decimal | None
    upload_speed_mbps: Decimal | None
    monthly_price: Decimal | None
    installation_fee: Decimal | None
    currency: str | None
    contract_id: uuid.UUID | None
    sla_reference_available: bool
    minimum_uptime_percentage: Decimal | None
    max_response_time_p95_minutes: int | None
    max_restoration_time_p95_minutes: int | None
    minimum_jobs_within_sla_percentage: Decimal | None
    capacity_record_id: uuid.UUID | None
    max_concurrent_installations: int | None
    average_installation_lead_days: int | None
    active_installation_jobs: int
    capacity_evidence_available: bool
    sla_metric_id: uuid.UUID | None
    uptime_percentage: Decimal | None
    response_time_p95_minutes: int | None
    restoration_time_p95_minutes: int | None
    jobs_within_sla_percentage: Decimal | None
    sla_evidence_available: bool
    conflict_disclosure_status: Literal["pending", "cleared", "conflict_found", "recused"] | None
    conflict_disclosure_valid_until: date | None
    selection_eligible: bool
    blockers: list[str]


class IspJobView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    job_type: Literal["mosque_installation"]
    mosque_id: uuid.UUID
    mosque_name: str
    status: Literal[
        "assigned",
        "accepted",
        "declined",
        "scheduled",
        "in_progress",
        "completion_submitted",
        "returned",
        "verified",
        "cancelled",
        "expired",
    ]
    priority: int
    scheduled_at: datetime | None
    due_at: datetime | None
    access_expires_at: datetime
    completed_at: datetime | None
    verified_at: datetime | None
    created_at: datetime


class IspJobDecline(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str = Field(min_length=5, max_length=1000)


class IspJobSchedule(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scheduled_at: AwareDatetime


class IspJobStatusChange(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    status: Literal["in_progress"]
    reason: str | None = Field(default=None, max_length=1000)
