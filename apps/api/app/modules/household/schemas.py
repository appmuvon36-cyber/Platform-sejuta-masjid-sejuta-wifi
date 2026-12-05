"""DTOs for the public household interest form and privacy notice."""

from __future__ import annotations

import re
import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, field_validator

from app.core.types import AddressInput, StrictModel

# Product decision (2026-12-05): no OTP; the phone number is digits only.
PHONE_DIGITS = r"^[0-9]{8,15}$"
PUBLIC_REFERENCE = r"^HIF-[A-Za-z0-9_-]{24}$"
_PURPOSE_CODE = r"^[a-z][a-z_]{2,62}$"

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

    @field_validator("consents")
    @classmethod
    def _purpose_codes(cls, value: dict[str, bool]) -> dict[str, bool]:
        bad = [key for key in value if not re.fullmatch(_PURPOSE_CODE, key)]
        if bad:
            raise ValueError("unknown consent purpose format")
        return value


class InterestReceipt(BaseModel):
    public_reference: str
    status: Literal["submitted"]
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


class PrivacyNoticeView(BaseModel):
    notice_id: uuid.UUID
    notice_code: str
    version: str
    locale: str
    content: str
    effective_at: datetime
    purposes: list[ProcessingPurposeView]
