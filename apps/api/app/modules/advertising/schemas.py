"""Request and response DTOs for advertising (API_CONTRACTS §9.2).

Targeting is contextual (placement) and aggregate-geographic (region) only;
no household data is ever used or returned.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

VerificationStatus = Literal["pending", "verified", "suspended"]
PageContext = Literal[
    "public_home",
    "public_campaign_list",
    "public_campaign_detail",
    "public_mosque_detail",
    "public_articles",
]
PlacementFormat = Literal["banner", "card", "native"]
PlacementStatus = Literal["available", "disabled"]
Objective = Literal["awareness", "traffic", "announcement"]
AdCampaignStatus = Literal[
    "draft",
    "in_review",
    "changes_required",
    "approved",
    "published",
    "paused",
    "completed",
    "rejected",
]
ModerationState = Literal["pending", "approved", "rejected"]
EventType = Literal["impression", "click"]

PlacementKey = Annotated[str, StringConstraints(pattern=r"^[a-z][a-z0-9_.]{2,63}$")]
Phone = Annotated[str, StringConstraints(pattern=r"^[0-9]{8,15}$")]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]
LandingUrl = Annotated[
    str,
    StringConstraints(max_length=500, pattern=r"^https://[A-Za-z0-9.-]+(:[0-9]{2,5})?(/[^\s]*)?$"),
]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# --- inputs -----------------------------------------------------------------


class AdvertiserInput(_Input):
    name: Annotated[str, StringConstraints(min_length=2, max_length=200)]
    billing_email: EmailStr
    billing_phone: Phone | None = None


class AdvertiserVerification(_Input):
    decision: Literal["verified", "suspended"]


class PlacementCreate(_Input):
    key: PlacementKey
    name: Annotated[str, StringConstraints(min_length=3, max_length=120)]
    page_context: PageContext
    format: PlacementFormat
    width: Annotated[int, Field(ge=50, le=4000)] | None = None
    height: Annotated[int, Field(ge=50, le=4000)] | None = None
    policy: Annotated[str, StringConstraints(max_length=1000)] | None = None


class PlacementUpdate(_Input):
    name: Annotated[str, StringConstraints(min_length=3, max_length=120)]
    page_context: PageContext
    format: PlacementFormat
    width: Annotated[int, Field(ge=50, le=4000)] | None = None
    height: Annotated[int, Field(ge=50, le=4000)] | None = None
    status: PlacementStatus
    policy: Annotated[str, StringConstraints(max_length=1000)] | None = None


class _AdCampaignFields(_Input):
    name: Annotated[str, StringConstraints(min_length=3, max_length=160)]
    objective: Objective
    start_at: datetime
    end_at: datetime
    budget: Annotated[Decimal, Field(gt=0, max_digits=18, decimal_places=2)]
    sponsored_label: Annotated[str, StringConstraints(min_length=3, max_length=40)] = "Bersponsor"

    @model_validator(mode="after")
    def _period(self) -> _AdCampaignFields:
        if self.end_at <= self.start_at:
            raise ValueError("end_at must be after start_at")
        if self.start_at.tzinfo is None or self.end_at.tzinfo is None:
            raise ValueError("timestamps must include a timezone")
        return self


class AdCampaignCreate(_AdCampaignFields):
    advertiser_id: uuid.UUID


class AdCampaignUpdate(_AdCampaignFields):
    pass


class CreativeInput(_Input):
    headline: Annotated[str, StringConstraints(min_length=3, max_length=90)]
    body: Annotated[str, StringConstraints(max_length=280)] | None = None
    call_to_action: Annotated[str, StringConstraints(min_length=2, max_length=30)] | None = None
    landing_url: LandingUrl


class AdPlacementLinkInput(_Input):
    placement_id: uuid.UUID
    region_id: uuid.UUID | None = None


class ReviewDecision(_Input):
    decision: Literal["approved", "changes_required", "rejected"]
    note: Note | None = None

    @model_validator(mode="after")
    def _note_required(self) -> ReviewDecision:
        if self.decision != "approved" and self.note is None:
            raise ValueError("a note is required unless the campaign is approved")
        return self


class AdEventInput(_Input):
    ad_campaign_id: uuid.UUID
    placement_id: uuid.UUID
    event_type: EventType


# --- outputs ----------------------------------------------------------------


class AdvertiserView(BaseModel):
    id: uuid.UUID
    name: str
    billing_email: str
    billing_phone: str | None
    verification_status: VerificationStatus
    verified_at: datetime | None
    created_by: uuid.UUID | None
    created_at: datetime
    campaign_count: int


class PlacementView(BaseModel):
    id: uuid.UUID
    key: str
    name: str
    page_context: PageContext
    format: PlacementFormat
    width: int | None
    height: int | None
    status: PlacementStatus
    policy: str | None
    created_at: datetime


class AdCampaignMetrics(BaseModel):
    impressions: int
    clicks: int
    ctr_percent: Decimal


class AdCampaignView(BaseModel):
    id: uuid.UUID
    advertiser_id: uuid.UUID
    advertiser_name: str
    advertiser_verified: bool
    name: str
    objective: Objective
    status: AdCampaignStatus
    start_at: datetime
    end_at: datetime
    budget: Decimal
    currency: str
    sponsored_label: str
    submitted_by: uuid.UUID | None
    submitted_at: datetime | None
    approved_by: uuid.UUID | None
    approved_at: datetime | None
    review_note: str | None
    published_at: datetime | None
    created_by: uuid.UUID | None
    created_at: datetime
    metrics: AdCampaignMetrics


class CreativeView(BaseModel):
    id: uuid.UUID
    headline: str
    body: str | None
    call_to_action: str | None
    landing_url: str
    moderation_state: ModerationState
    created_at: datetime


class AdPlacementLinkView(BaseModel):
    id: uuid.UUID
    placement_id: uuid.UUID
    placement_key: str
    placement_name: str
    region_id: uuid.UUID | None
    region_name: str | None


class AdCampaignDetail(BaseModel):
    campaign: AdCampaignView
    creatives: list[CreativeView]
    placements: list[AdPlacementLinkView]


class PublicAdView(BaseModel):
    ad_campaign_id: uuid.UUID
    placement_id: uuid.UUID
    creative_id: uuid.UUID
    headline: str
    body: str | None
    call_to_action: str | None
    landing_url: str
    sponsored_label: str
    advertiser_name: str


class AdEventResult(BaseModel):
    recorded: bool
