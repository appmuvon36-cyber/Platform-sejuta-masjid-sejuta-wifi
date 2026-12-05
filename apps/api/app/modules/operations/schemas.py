"""DTOs for admin operations: work queues, user search and role governance
(API_CONTRACTS §10)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

ProfileStatus = Literal["active", "suspended", "closed"]
RequestStatus = Literal["pending", "approved", "rejected", "cancelled", "expired"]
RoleKey = Annotated[str, StringConstraints(pattern=r"^[a-z][a-z_]{2,63}$")]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=500)]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class QueueItem(BaseModel):
    key: str
    label: str
    count: int
    link_path: str


class UserRoleAssignmentView(BaseModel):
    id: uuid.UUID
    role_key: str
    role_name: str
    scope_type: Literal["platform", "region"]
    scope_id: uuid.UUID | None
    grant_channel: Literal["workflow", "bootstrap"]
    granted_by_name: str | None
    approved_by_name: str | None
    reason: str
    valid_from: datetime
    expires_at: datetime | None
    revoked_at: datetime | None
    revoke_reason: str | None


class UserMembershipView(BaseModel):
    organization_id: uuid.UUID
    organization_name: str | None
    organization_type: str
    role_key: str
    status: str


class UserView(BaseModel):
    id: uuid.UUID
    display_name: str | None
    status: ProfileStatus
    created_at: datetime
    active_roles: list[str]


class UserDetail(BaseModel):
    user: UserView
    role_assignments: list[UserRoleAssignmentView]
    memberships: list[UserMembershipView]


class AccountStatusChange(_Input):
    status: Literal["active", "suspended"]
    reason: Reason


class RoleRequestCreate(_Input):
    profile_id: uuid.UUID
    role_key: RoleKey
    reason: Reason
    valid_days: Annotated[int, Field(ge=1, le=730)] | None = None


class RoleRequestView(BaseModel):
    id: uuid.UUID
    profile_id: uuid.UUID
    profile_name: str | None
    role_key: str
    reason: str
    status: RequestStatus
    requested_by: uuid.UUID
    requested_by_name: str | None
    decided_by: uuid.UUID | None
    decided_by_name: str | None
    decided_at: datetime | None
    decision_reason: str | None
    expires_at: datetime
    created_at: datetime
    assignment_id: uuid.UUID | None


class RoleDecision(_Input):
    reason: Reason | None = None


class Rejection(_Input):
    reason: Reason


class FinalizeRequest(_Input):
    approval_request_id: uuid.UUID


class Revocation(_Input):
    reason: Reason
