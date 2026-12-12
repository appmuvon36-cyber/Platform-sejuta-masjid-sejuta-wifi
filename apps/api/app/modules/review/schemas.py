"""DTOs for platform review: mosque verification, province readiness
metrics and campaign review (API_CONTRACTS §4, §10)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.modules.mosque.schemas import CampaignDescription, CampaignSummaryText, CampaignTitle

MosqueStatus = Literal["draft", "submitted", "under_review", "verified", "rejected", "suspended"]
OrganizationStatus = Literal["pending", "approved", "suspended", "rejected"]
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
    province_name: str | None
    city_name: str | None
    district_name: str | None
    village_name: str | None
    address_line: str | None
    document_count: int
    campaign_count: int


class MosqueDecision(_Input):
    decision: Literal["verified", "rejected", "suspended"]
    note: Note | None = None

    @model_validator(mode="after")
    def _note_for_negative(self) -> Self:
        if self.decision in ("rejected", "suspended") and not self.note:
            raise ValueError("A note is required to reject or suspend a mosque.")
        return self


class DocumentReview(_Input):
    decision: Literal["approved", "rejected"]
    note: Note | None = None

    @model_validator(mode="after")
    def _note_for_reject(self) -> Self:
        if self.decision == "rejected" and not self.note:
            raise ValueError("A note is required to reject a document.")
        return self


class PlatformOverview(BaseModel):
    """Programme totals over every mosque and campaign (aggregate, non-PII)."""

    verified_mosques: int
    open_campaigns: int
    campaigns_target_reached: int
    active_services: int
    valid_interests: int


class GeoProvinceMetrics(BaseModel):
    """Aggregate, non-PII readiness figures for one province (mosque address)."""

    code: str
    name: str
    mosques_total: int
    mosques_verified: int
    mosques_without_campaign: int
    campaigns_collecting: int
    campaigns_in_progress: int
    campaigns_active: int
    target_interests: int
    collected_interests: int
    valid_interests: int


class AdminCampaignView(BaseModel):
    id: uuid.UUID
    mosque_id: uuid.UUID
    mosque_name: str
    province_name: str | None
    title: str
    summary: str
    status: CampaignStatus
    target_interest_count: int
    valid_interest_count: int
    submitted_at: datetime | None
    approved_at: datetime | None
    published_at: datetime | None
    collection_deadline: datetime | None
    created_at: datetime


# Approving and publishing are one action (POST .../approve, ADR 0012).
CampaignTarget = Literal["changes_required", "rejected", "collecting", "paused", "cancelled"]


class AdminCampaignUpdate(_Input):
    """The official team corrects a mosque's campaign form (ADR 0015). Only the
    fields sent change. The target is locked by the database once the campaign
    has left editing (IMMUTABLE_FIELDS)."""

    version: Annotated[int, Field(ge=1)]
    title: CampaignTitle | None = None
    summary: CampaignSummaryText | None = None
    description: CampaignDescription | None = None
    collection_deadline: datetime | None = None
    target_interest_count: Annotated[int | None, Field(ge=1, le=10_000)] = None

    @model_validator(mode="after")
    def _something_changes(self) -> Self:
        fields = (
            self.title,
            self.summary,
            self.description,
            self.collection_deadline,
            self.target_interest_count,
        )
        if all(f is None for f in fields):
            raise ValueError("Send at least one field to change.")
        if self.collection_deadline is not None and self.collection_deadline.tzinfo is None:
            raise ValueError("The collection deadline needs a time zone.")
        return self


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


class ManagerContact(BaseModel):
    """Account contact of one active mosque manager (mosque.contact.read)."""

    profile_id: uuid.UUID
    display_name: str | None
    role: str
    phone_number: str | None
    email: str | None


class MosqueContactRow(BaseModel):
    """One mosque in the official team's follow-up list with its managers."""

    mosque_id: uuid.UUID
    mosque_name: str
    organization_legal_name: str
    verification_status: MosqueStatus
    city_name: str | None
    province_name: str | None
    registered_at: datetime
    campaign_count: int
    latest_campaign_id: uuid.UUID | None
    latest_campaign_title: str | None
    latest_campaign_status: CampaignStatus | None
    managers: list[ManagerContact]
