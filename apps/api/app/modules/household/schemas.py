"""DTOs for the public household interest form and privacy notice."""

from __future__ import annotations

import re
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.types import PHONE_DIGITS, AddressInput, StrictModel

PUBLIC_REFERENCE = r"^HIF-[A-Za-z0-9_-]{24}$"
_PURPOSE_CODE = r"^[a-z][a-z_]{2,62}$"
PACKAGE_CODE = r"^[A-Z0-9][A-Z0-9_-]{1,39}$"

ConnectivityNeed = Literal["home_internet", "work_from_home", "education", "small_business"]
ContactChannel = Literal["whatsapp", "sms", "phone_call"]


class InterestSubmission(StrictModel):
    household_name: Annotated[str, Field(min_length=2, max_length=120)]
    phone: Annotated[str, Field(pattern=PHONE_DIGITS)]
    address: AddressInput
    connectivity_need: ConnectivityNeed
    preferred_contact_channel: ContactChannel
    privacy_notice_version: Annotated[str, Field(pattern=r"^[0-9A-Za-z.\-]{1,32}$")]
    consents: Annotated[dict[str, bool], Field(min_length=1, max_length=20)]
    campaign_terms_acknowledged: bool
    # Owner decision 2026-12-09 (ADR 0006): the household picks a paid program package.
    program_package_code: Annotated[str, Field(pattern=PACKAGE_CODE)]

    @field_validator("consents")
    @classmethod
    def _purpose_codes(cls, value: dict[str, bool]) -> dict[str, bool]:
        bad = [key for key in value if not re.fullmatch(_PURPOSE_CODE, key)]
        if bad:
            raise ValueError("unknown consent purpose format")
        return value


class ProgramPackageView(BaseModel):
    code: str
    name: str
    download_speed_mbps: int
    monthly_price: Decimal
    currency: str


class InterestReceipt(BaseModel):
    public_reference: str
    status: str
    message: str


class InterestStatus(BaseModel):
    status: str
    submitted_at: datetime
    campaign_slug: str
    campaign_title: str | None
    mosque_name: str | None


class ProcessingPurposeView(BaseModel):
    purpose_code: str
    name: str
    description: str
    lawful_basis: str
    required: bool


class NoticeView(BaseModel):
    """A published privacy notice without consent purposes (transparency only)."""

    notice_id: uuid.UUID
    notice_code: str
    version: str
    locale: str
    content: str
    effective_at: datetime


class PrivacyNoticeView(BaseModel):
    notice_id: uuid.UUID
    notice_code: str
    version: str
    locale: str
    content: str
    effective_at: datetime
    purposes: list[ProcessingPurposeView]


# --- platform-team master data (ADR 0003, migration 0022) ---------------------

InterestState = Literal[
    "submitted", "valid", "invalid", "withdrawn", "contacted", "converted", "closed"
]
OperatorTarget = Literal["contacted", "invalid", "withdrawn", "converted", "closed"]
ReasonCode = Annotated[str, Field(pattern=r"^[A-Z][A-Z_]{2,63}$")]


class HouseholdInterestRow(BaseModel):
    id: uuid.UUID
    household_id: uuid.UUID
    campaign_id: uuid.UUID
    campaign_title: str | None
    mosque_name: str | None
    status: InterestState
    capture_channel: Literal["web", "pwa", "assisted"]
    connectivity_need: str | None
    program_package_name: str | None
    program_package_monthly_price: Decimal | None
    preferred_contact_channel: ContactChannel | None
    household_name: str | None
    phone: str | None
    province_name: str | None
    city_name: str | None
    district_name: str | None
    village_name: str | None
    anonymized: bool
    submitted_at: datetime
    updated_at: datetime


class InterestEventView(BaseModel):
    from_status: str | None
    to_status: str
    reason_code: str | None
    occurred_at: datetime


class HouseholdInterestDetail(HouseholdInterestRow):
    province_code: str
    city_code: str | None
    district_code: str | None
    village_code: str | None
    postal_code: str | None
    address_line: str | None
    latitude: float | None
    longitude: float | None
    invalid_reason_code: str | None
    events: list[InterestEventView]


class AssistedInterestCreate(InterestSubmission):
    campaign_id: uuid.UUID


class AssistedInterestCreated(BaseModel):
    public_reference: str
    interest: HouseholdInterestDetail


class HouseholdContactUpdate(StrictModel):
    household_name: Annotated[str, Field(min_length=2, max_length=120)] | None = None
    phone: Annotated[str, Field(pattern=PHONE_DIGITS)] | None = None
    preferred_contact_channel: ContactChannel | None = None
    address: AddressInput | None = None


class InterestStatusChange(StrictModel):
    to_status: OperatorTarget
    reason_code: ReasonCode | None = None

    @model_validator(mode="after")
    def _reason_for_invalid(self) -> Self:
        if self.to_status == "invalid" and self.reason_code is None:
            raise ValueError("A reason code is required to mark an interest invalid.")
        return self


class BulkInterestStatusChange(InterestStatusChange):
    interest_ids: Annotated[list[uuid.UUID], Field(min_length=1, max_length=100)]


class BulkStatusResult(BaseModel):
    updated: list[uuid.UUID]
    skipped: list[uuid.UUID]
