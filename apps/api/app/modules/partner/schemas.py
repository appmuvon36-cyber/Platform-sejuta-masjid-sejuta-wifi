"""Allow-listed ISP registry projections (API_CONTRACTS §6)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


ApplicationStatus = Literal[
    "draft", "submitted", "under_review", "changes_required",
    "approved", "rejected", "suspended", "terminated",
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

    reason: str | None = None


class PartnerRejection(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str = Field(min_length=10, max_length=2000)
    reason_code: str = Field(min_length=3, max_length=64, pattern='^[A-Z][A-Z0-9_]*


class PartnerDecisionResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    application_status: ApplicationStatus
    operational_status: OperationalStatus
    approval_at: datetime | None
    updated_at: datetime
)


class PartnerDecisionResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    application_status: ApplicationStatus
    operational_status: OperationalStatus
    approval_at: datetime | None
    updated_at: datetime
