"""DTOs for the mosque portal (API_CONTRACTS §4). Explicit allow-lists only."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

from app.core.types import AddressInput, AreaCodes, AreaView, GeoPoint, StrictModel

MosqueType = Literal[
    "masjid_negara",
    "masjid_nasional",
    "masjid_raya",
    "masjid_agung",
    "masjid_besar",
    "masjid_jami",
    "masjid_bersejarah",
    "masjid_tempat_publik",
    "musala",
]
MosqueName = Annotated[str, Field(min_length=3, max_length=200)]
Description = Annotated[str, Field(max_length=5000)]
Capacity = Annotated[int, Field(gt=0, le=1_000_000)]


class MosqueRegistrationRequest(StrictModel):
    organization_legal_name: Annotated[str, Field(min_length=2, max_length=200)]
    registration_number: Annotated[str | None, Field(default=None, max_length=100)] = None
    name: MosqueName
    description: Description | None = None
    mosque_type: MosqueType | None = None
    capacity_estimate: Capacity | None = None
    address: AddressInput


class MosqueUpdateRequest(StrictModel):
    version: Annotated[int, Field(ge=1)]
    name: MosqueName | None = None
    description: Description | None = None
    mosque_type: MosqueType | None = None
    capacity_estimate: Capacity | None = None
    public_visibility: bool | None = None
    address: AddressInput | None = None


class RegionView(BaseModel):
    id: uuid.UUID
    code: str
    name: str


class AddressView(BaseModel):
    area: AreaView
    postal_code: str | None
    address_line: str | None
    location: GeoPoint | None


class MosqueProfile(BaseModel):
    id: uuid.UUID
    organization_id: uuid.UUID
    organization_status: str
    slug: str
    name: str
    description: str | None
    mosque_type: str | None
    capacity_estimate: int | None
    verification_status: str
    verification_note: str | None
    public_visibility: bool
    submitted_at: datetime | None
    verified_at: datetime | None
    region: RegionView | None
    address: AddressView | None
    version: int
    can_manage: bool


class MosqueMembershipView(BaseModel):
    organization_id: uuid.UUID
    organization_name: str
    organization_status: str
    role: str
    mosque: MosqueProfile | None


class BoardMemberInput(StrictModel):
    full_name: Annotated[str, Field(min_length=2, max_length=120)]
    position_title: Annotated[str, Field(min_length=2, max_length=80)]
    public_visible: bool = False
    valid_from: date | None = None
    valid_until: date | None = None

    @model_validator(mode="after")
    def _dates(self) -> BoardMemberInput:
        if self.valid_from and self.valid_until and self.valid_until < self.valid_from:
            raise ValueError("valid_until must not be before valid_from")
        return self


class BoardMemberUpdate(StrictModel):
    full_name: Annotated[str | None, Field(default=None, min_length=2, max_length=120)] = None
    position_title: Annotated[str | None, Field(default=None, min_length=2, max_length=80)] = None
    public_visible: bool | None = None
    status: Literal["active", "inactive"] | None = None
    valid_until: date | None = None


class BoardMemberView(BaseModel):
    id: uuid.UUID
    full_name: str
    position_title: str
    public_visible: bool
    status: str
    valid_from: date
    valid_until: date | None


CampaignTitle = Annotated[str, Field(min_length=5, max_length=160)]
CampaignSummaryText = Annotated[str, Field(min_length=10, max_length=500)]
CampaignDescription = Annotated[str, Field(max_length=10_000)]
EligibilityAreas = Annotated[list[AreaCodes], Field(min_length=1, max_length=50)]


class CampaignCreateRequest(StrictModel):
    title: CampaignTitle
    summary: CampaignSummaryText
    description: CampaignDescription | None = None
    collection_deadline: datetime | None = None
    eligibility_areas: EligibilityAreas


class CampaignUpdateRequest(StrictModel):
    version: Annotated[int, Field(ge=1)]
    title: CampaignTitle | None = None
    summary: CampaignSummaryText | None = None
    description: CampaignDescription | None = None
    collection_deadline: datetime | None = None


class EligibilityAreasRequest(StrictModel):
    areas: EligibilityAreas


class CampaignEventView(BaseModel):
    from_status: str | None
    to_status: str
    reason_code: str | None
    occurred_at: datetime


class MosqueCampaignView(BaseModel):
    id: uuid.UUID
    mosque_id: uuid.UUID
    slug: str
    title: str
    summary: str
    description: str | None
    status: str
    target_interest_count: int
    valid_interest_count: int
    submitted_at: datetime | None
    approved_at: datetime | None
    published_at: datetime | None
    collection_deadline: datetime | None
    target_reached_at: datetime | None
    closed_at: datetime | None
    created_at: datetime
    version: int
    editable: bool


class CampaignDetailView(MosqueCampaignView):
    eligibility_areas: list[AreaView]
    events: list[CampaignEventView]
