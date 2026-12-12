"""Request and response DTOs for /auth endpoints (explicit allow-listed fields)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, field_validator

from app.core.types import PHONE_DIGITS
from app.core.url_safety import is_safe_redirect_path


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, frozen=True)


class SessionCreateRequest(BaseModel):
    # No whitespace stripping here: passwords are passed through untouched.
    model_config = ConfigDict(extra="forbid", frozen=True)

    grant_type: Literal["password"]
    email: Annotated[EmailStr, Field(max_length=254)]
    password: Annotated[str, Field(min_length=8, max_length=128)]
    redirect_to: Annotated[str | None, Field(default=None, max_length=512)] = None

    @field_validator("redirect_to")
    @classmethod
    def _safe_redirect(cls, value: str | None) -> str | None:
        if value is not None and not is_safe_redirect_path(value):
            raise ValueError("redirect_to must be a relative application path")
        return value


DisplayName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]


class AccountCreateRequest(BaseModel):
    # Passwords are passed through untouched (no stripping).
    model_config = ConfigDict(extra="forbid", frozen=True)

    display_name: DisplayName
    email: Annotated[EmailStr, Field(max_length=254)]
    password: Annotated[str, Field(min_length=10, max_length=128)]
    password_confirmation: Annotated[str, Field(min_length=10, max_length=128)]


Password = Annotated[str, Field(min_length=10, max_length=128)]


class PasswordRecoveryRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    email: Annotated[EmailStr, Field(max_length=254)]


class PasswordResetRequest(BaseModel):
    # Passwords and the token are passed through untouched (no stripping).
    model_config = ConfigDict(extra="forbid", frozen=True)

    recovery_token: Annotated[str, Field(min_length=20, max_length=4096)]
    password: Password
    password_confirmation: Password


class PasswordChangeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    current_password: Annotated[str, Field(min_length=8, max_length=128)]
    password: Password
    password_confirmation: Password


class PasswordStatus(BaseModel):
    status: Literal["recovery_requested", "password_updated"]
    message: str


class ProfileUpdate(_Strict):
    display_name: DisplayName


class PhoneUpdate(_Strict):
    """The account's own phone number: digits only, no OTP (decision 2026-12-05).
    Mosque managers must set it so the official team can follow them up. The
    version of the mosque manager privacy notice shown beside the field is
    recorded with the change (ADR 0013)."""

    phone_number: Annotated[str, Field(pattern=PHONE_DIGITS)]
    privacy_notice_version: Annotated[str, Field(pattern=r"^[0-9A-Za-z.\-]{1,32}$")]


class AccountCreated(BaseModel):
    status: Literal["confirmation_pending"]
    message: str


class ActorView(BaseModel):
    id: uuid.UUID
    email: str | None
    display_name: str | None
    phone_number: str | None
    status: str
    active_organization_id: uuid.UUID | None


class MembershipView(BaseModel):
    organization_id: uuid.UUID
    organization_type: str
    organization_name: str
    organization_status: str
    role: str
    status: str


class RoleAssignmentView(BaseModel):
    role: str


class MfaStatus(BaseModel):
    required: bool
    satisfied: bool
    verified_factor_count: int | None = Field(
        description="Number of verified factors; reported only while MFA is required and pending."
    )


class MeView(BaseModel):
    actor: ActorView
    memberships: list[MembershipView]
    role_assignments: list[RoleAssignmentView]
    capabilities: list[str]
    mfa: MfaStatus


class SessionEstablished(BaseModel):
    me: MeView
    csrf_token: str
    access_expires_at: datetime
    redirect_to: str | None


class SessionView(BaseModel):
    session_id: uuid.UUID
    created_at: datetime
    last_seen_at: datetime
    user_agent_summary: str | None
    current: bool


class FactorView(BaseModel):
    id: uuid.UUID
    factor_type: str
    status: str
    friendly_name: str | None


class StepUpState(BaseModel):
    aal: Literal["aal1", "aal2"]
    last_verified_at: datetime | None
    fresh_until: datetime | None
    factors: list[FactorView]


class ChallengeRequest(_Strict):
    factor_id: uuid.UUID


class ChallengeView(BaseModel):
    challenge_id: uuid.UUID
    expires_at: datetime


class VerifyRequest(_Strict):
    factor_id: uuid.UUID
    challenge_id: uuid.UUID
    code: Annotated[str, Field(pattern=r"^[0-9]{6}$")]


class EnrollRequest(_Strict):
    friendly_name: Annotated[str, Field(min_length=1, max_length=64, pattern=r"^[\w .@-]+$")]


class EnrollView(BaseModel):
    factor_id: uuid.UUID
    qr_code_svg: str
    secret: str
    uri: str


class RoleView(BaseModel):
    key: str
    name: str
    scope_type: str
    requires_mfa: bool
    permissions: list[str]
