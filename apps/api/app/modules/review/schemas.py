"""DTOs for platform review: mosque verification,
operational regions and campaign review (API_CONTRACTS §4, §10)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

from app.core.types import CITY_CODE, PROVINCE_CODE

MosqueStatus = Literal["draft", "submitted", "under_review", "verified", "rejected", "suspended"]
OrganizationStatus = Literal["pending", "approved", "suspended", "rejected"]
RegionStatus = Literal["draft", "published", "archived"]
CampaignStatus = Literal[
    "draft",
    "under_review",
    "changes_required",
    "approved",
    "rejected",
    "published",
    "collecting",
    "paused",
    "target_reached",
    "isp_validation",
    "customer_confirmation",
    "installation",
    "activation_pending",
    "active",
    "renewal_review",
    "renewed",
    "expired",
    "cancelled",
]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]
ShortReason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=64)]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AdminRegionRef(BaseModel):
    id: uuid.UUID
    code: str
    name: str


class AdminMosqueView(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    organization_legal_name: str
    organization_status: OrganizationStatus
    registration_number: str | None
    name: str
    slug: str
    mosque_type: str | None
    verification_status: MosqueStatus
    verification_note: str | None
    public_visibility: bool
    submitted_at: datetime | None
    verified_at: datetime | None
    created_at: datetime
    region: AdminRegionRef | None
    suggested_region: AdminRegionRef | None
    province_name: str | None
    city_name: str | None
    district_name: str | None
    village_name: str | None
    address_line: str | None
    document_count: int
    campaign_count: int


class MosqueDecision(_Input):
    decision: Literal["under_review", "verified", "rejected", "suspended"]
    note: Note | None = None

    @model_validator(mode="after")
    def _note_for_negative(self) -> Self:
        if self.decision in ("rejected", "suspended") and not self.note:
            raise ValueError("A note is required to reject or suspend a mosque.")
        return self


class MosqueRegionChange(_Input):
    region_id: uuid.UUID


class DocumentReview(_Input):
    decision: Literal["approved", "rejected"]
    note: Note | None = None

    @model_validator(mode="after")
    def _note_for_reject(self) -> Self:
        if self.decision == "rejected" and not self.note:
            raise ValueError("A note is required to reject a document.")
        return self


class RegionAreaView(BaseModel):
    id: uuid.UUID
    province_code: str
    province_name: str | None
    city_code: str | None
    city_name: str | None


class AdminRegionView(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    status: RegionStatus
    published_at: datetime | None
    mosque_count: int
    areas: list[RegionAreaView]


class GeoRegionMetrics(BaseModel):
    """Aggregate, non-PII readiness figures for one published region."""

    id: uuid.UUID
    code: str
    name: str
    area_count: int
    mosques_total: int
    mosques_verified: int
    mosques_without_campaign: int
    campaigns_collecting: int
    campaigns_in_progress: int
    campaigns_active: int
    target_interests: int
    collected_interests: int
    valid_interests: int


class RegionCreate(_Input):
    code: Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9-]{1,62}$")]
    name: Annotated[str, StringConstraints(min_length=2, max_length=120)]


class RegionUpdate(_Input):
    name: Annotated[str, StringConstraints(min_length=2, max_length=120)] | None = None
    status: RegionStatus | None = None


class RegionAreaCreate(_Input):
    province_code: Annotated[str, StringConstraints(pattern=PROVINCE_CODE)]
    city_code: Annotated[str, StringConstraints(pattern=CITY_CODE)] | None = None

    @model_validator(mode="after")
    def _city_in_province(self) -> Self:
        if self.city_code is not None and not self.city_code.startswith(self.province_code + "."):
            raise ValueError("The city must belong to the province.")
        return self


class AdminCampaignView(BaseModel):
    id: uuid.UUID
    mosque_id: uuid.UUID
    mosque_name: str
    region_name: str | None
    title: str
    summary: str
    status: CampaignStatus
    target_interest_count: int
    valid_interest_count: int
    area_count: int
    submitted_at: datetime | None
    approved_at: datetime | None
    published_at: datetime | None
    collection_deadline: datetime | None
    created_at: datetime


CampaignTarget = Literal[
    "approved", "changes_required", "rejected", "published", "collecting", "paused", "cancelled"
]


class CampaignDecision(_Input):
    to_status: CampaignTarget
    reason: ShortReason | None = None

    @model_validator(mode="after")
    def _reason_when_needed(self) -> Self:
        if self.to_status in ("changes_required", "rejected", "paused", "cancelled") and not (
            self.reason
        ):
            raise ValueError("A short reason is required for this decision.")
        return self
