"""Request and response DTOs for sponsorship (API_CONTRACTS §9.1).

Responses are allow-listed per actor: platform operators see operational
fields; sponsor organizations see only their own agreements, approved
allocations and published impact (RBAC §6.3).
"""

from __future__ import annotations

import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

OrganizationKind = Literal["company", "foundation", "government", "community", "individual"]
ProgramType = Literal["mosque_wifi", "service_renewal", "regional_program", "general_support"]
ApplicationStatus = Literal["submitted", "under_review", "accepted", "rejected", "withdrawn"]
VerificationStatus = Literal["pending", "verified", "rejected", "suspended"]
RiskStatus = Literal["unassessed", "low", "medium", "high"]
AgreementStatus = Literal["draft", "active", "completed", "terminated"]
AllocationStatus = Literal["proposed", "approved", "rejected", "released"]
AllocationPurpose = Literal[
    "installation", "service_period", "renewal", "equipment", "program_operations"
]
PaymentStatus = Literal["unpaid", "partial", "paid"]
ReportStatus = Literal["draft", "published", "withdrawn"]

Money = Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=2)]
Currency = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]
Phone = Annotated[str, StringConstraints(pattern=r"^[0-9]{8,15}$")]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# --- inputs -----------------------------------------------------------------


class ApplicationCreate(_Input):
    organization_name: Annotated[str, StringConstraints(min_length=2, max_length=200)]
    organization_kind: OrganizationKind
    registration_number: Annotated[str, StringConstraints(min_length=1, max_length=100)] | None = (
        None
    )
    contact_name: Annotated[str, StringConstraints(min_length=2, max_length=120)]
    contact_email: EmailStr
    contact_phone: Phone
    program_interest: ProgramType
    intended_amount: Money | None = None
    message: Annotated[str, StringConstraints(max_length=2000)] | None = None


class DecisionNote(_Input):
    note: Note | None = None


class RequiredNote(_Input):
    note: Note


class SponsorVerification(_Input):
    decision: Literal["verified", "rejected", "suspended"]
    risk_status: RiskStatus
    reason: Note | None = None


class SponsorProfileUpdate(_Input):
    contact_email: EmailStr
    contact_phone: Phone
    public_acknowledgement: bool
    public_name: Annotated[str, StringConstraints(min_length=2, max_length=120)] | None = None


class AgreementCreate(_Input):
    sponsor_id: uuid.UUID
    program_type: ProgramType
    title: Annotated[str, StringConstraints(min_length=3, max_length=160)]
    agreement_number: Annotated[
        str, StringConstraints(pattern=r"^[A-Za-z0-9][A-Za-z0-9/._-]{2,63}$")
    ]
    committed_amount: Money
    currency: Currency = "IDR"
    start_date: date
    end_date: date
    restrictions: Annotated[str, StringConstraints(max_length=2000)] | None = None
    agreement_document_reference: Annotated[str, StringConstraints(max_length=200)] | None = None
    region_id: uuid.UUID | None = None


class AgreementUpdate(_Input):
    program_type: ProgramType
    title: Annotated[str, StringConstraints(min_length=3, max_length=160)]
    agreement_number: Annotated[
        str, StringConstraints(pattern=r"^[A-Za-z0-9][A-Za-z0-9/._-]{2,63}$")
    ]
    committed_amount: Money
    start_date: date
    end_date: date
    restrictions: Annotated[str, StringConstraints(max_length=2000)] | None = None
    agreement_document_reference: Annotated[str, StringConstraints(max_length=200)] | None = None
    region_id: uuid.UUID | None = None


class AgreementClose(_Input):
    outcome: Literal["completed", "terminated"]
    reason: Note


class AllocationCreate(_Input):
    campaign_id: uuid.UUID | None = None
    service_id: uuid.UUID | None = None
    allocated_amount: Money
    purpose: AllocationPurpose
    note: Annotated[str, StringConstraints(max_length=1000)] | None = None


class AllocationDecision(_Input):
    decision: Literal["approved", "rejected"]
    note: Note | None = None


class ImpactReportCreate(_Input):
    period_start: date
    period_end: date
    title: Annotated[str, StringConstraints(min_length=3, max_length=160)]
    narrative: Annotated[str, StringConstraints(max_length=4000)] | None = None


# --- outputs ----------------------------------------------------------------


class ApplicationView(BaseModel):
    id: uuid.UUID
    reference_number: str
    organization_name: str
    organization_kind: OrganizationKind
    registration_number: str | None
    contact_name: str
    contact_email: str
    contact_phone: str
    program_interest: ProgramType
    intended_amount: Decimal | None
    currency: str
    message: str | None
    status: ApplicationStatus
    review_note: str | None
    reviewed_at: datetime | None
    sponsor_id: uuid.UUID | None
    created_at: datetime


class SponsorView(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    display_name: str
    organization_kind: OrganizationKind
    contact_email: str
    contact_phone: str
    verification_status: VerificationStatus
    risk_status: RiskStatus
    status_reason: str | None
    verified_at: datetime | None
    public_acknowledgement: bool
    public_name: str | None
    created_by: uuid.UUID | None
    created_at: datetime
    agreement_count: int
    active_agreement_count: int


class OwnSponsorView(BaseModel):
    id: uuid.UUID
    display_name: str
    organization_kind: OrganizationKind
    contact_email: str
    contact_phone: str
    verification_status: VerificationStatus
    public_acknowledgement: bool
    public_name: str | None


class PublicSponsorView(BaseModel):
    id: uuid.UUID
    public_name: str
    organization_kind: OrganizationKind
    verified_at: datetime


class AgreementView(BaseModel):
    id: uuid.UUID
    sponsor_id: uuid.UUID
    sponsor_name: str
    program_type: ProgramType
    title: str
    agreement_number: str
    committed_amount: Decimal
    funded_amount: Decimal
    allocated_amount: Decimal
    available_amount: Decimal
    payment_status: PaymentStatus
    currency: str
    start_date: date
    end_date: date
    restrictions: str | None
    agreement_document_reference: str | None
    region_id: uuid.UUID | None
    status: AgreementStatus
    activated_at: datetime | None
    closed_at: datetime | None
    close_reason: str | None
    created_by: uuid.UUID | None
    created_at: datetime


class SponsorAgreementView(BaseModel):
    id: uuid.UUID
    program_type: ProgramType
    title: str
    agreement_number: str
    committed_amount: Decimal
    funded_amount: Decimal
    allocated_amount: Decimal
    payment_status: PaymentStatus
    currency: str
    start_date: date
    end_date: date
    restrictions: str | None
    status: AgreementStatus
    activated_at: datetime | None
    closed_at: datetime | None


class AllocationView(BaseModel):
    id: uuid.UUID
    sponsorship_id: uuid.UUID
    agreement_number: str
    campaign_id: uuid.UUID | None
    service_id: uuid.UUID | None
    campaign_title: str | None
    mosque_name: str | None
    allocated_amount: Decimal
    currency: str
    purpose: AllocationPurpose
    note: str | None
    status: AllocationStatus
    allocated_by: uuid.UUID
    approved_at: datetime | None
    decision_note: str | None
    created_at: datetime


class SponsorAllocationView(BaseModel):
    id: uuid.UUID
    campaign_title: str | None
    mosque_name: str | None
    service_status: str | None
    allocated_amount: Decimal
    currency: str
    purpose: AllocationPurpose
    status: AllocationStatus
    approved_at: datetime | None


class ImpactMetrics(BaseModel):
    allocation_count: int
    allocated_amount: Decimal
    campaigns_supported: int
    services_funded: int
    services_active: int
    mosques_reached: int
    funded_amount: Decimal
    committed_amount: Decimal


class ImpactReportView(BaseModel):
    id: uuid.UUID
    sponsorship_id: uuid.UUID
    agreement_number: str
    period_start: date
    period_end: date
    title: str
    narrative: str | None
    metrics: ImpactMetrics
    status: ReportStatus
    published_at: datetime | None
    created_at: datetime


class AgreementDetail(BaseModel):
    agreement: AgreementView
    allocations: list[AllocationView]
    impact_reports: list[ImpactReportView]


class SponsorAgreementDetail(BaseModel):
    agreement: SponsorAgreementView
    allocations: list[SponsorAllocationView]
    impact_reports: list[ImpactReportView]


class SponsorSummary(BaseModel):
    sponsor: OwnSponsorView
    active_agreements: int
    committed_amount: Decimal
    funded_amount: Decimal
    allocated_amount: Decimal
    mosques_reached: int
    services_active: int
    published_reports: int


class OpportunityView(BaseModel):
    campaign_id: uuid.UUID
    campaign_title: str
    campaign_status: str
    mosque_name: str
    region_name: str | None
    target_interest_count: int
    valid_interest_count: int
    approved_allocation_amount: Decimal
    service_id: uuid.UUID | None
    service_status: str | None
