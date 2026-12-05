"""The authenticated actor and the deny-by-default permission evaluation.

An actor's permissions come only from explicit grants stored in Postgres:
organization memberships (scoped to that organization) and platform/region
role assignments. There is no wildcard or super-user permission. Grants that
come from a role flagged ``requires_mfa`` are effective only when the access
token proves a verified second factor (``aal2``).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from typing import Literal

from app.modules.identity.tokens import VerifiedToken

ScopeType = Literal["organization", "platform", "region"]


@dataclass(frozen=True, slots=True)
class Grant:
    permission: str
    role: str
    scope_type: ScopeType
    scope_id: uuid.UUID | None
    requires_mfa: bool


@dataclass(frozen=True, slots=True)
class Membership:
    membership_id: uuid.UUID
    organization_id: uuid.UUID
    organization_type: str
    organization_name: str
    organization_status: str
    role: str
    status: str


@dataclass(frozen=True, slots=True)
class RoleAssignment:
    assignment_id: uuid.UUID
    role: str
    scope_type: Literal["platform", "region"]
    scope_id: uuid.UUID | None
    requires_mfa: bool


@dataclass(frozen=True, slots=True)
class Actor:
    profile_id: uuid.UUID
    display_name: str | None
    status: str
    token: VerifiedToken
    via_cookie: bool
    memberships: tuple[Membership, ...]
    assignments: tuple[RoleAssignment, ...]
    grants: tuple[Grant, ...] = field(default=())
    active_organization_id: uuid.UUID | None = None

    @property
    def session_id(self) -> uuid.UUID:
        return self.token.session_id

    def _in_active_context(self, grant: Grant) -> bool:
        # ISP organization grants are session-bound. Other organization roles
        # retain their explicit per-organization scope.
        if grant.scope_type == "organization" and grant.role.startswith("isp_"):
            return (
                self.active_organization_id is not None
                and grant.scope_id == self.active_organization_id
            )
        return True

    @property
    def mfa_required(self) -> bool:
        return any(grant.requires_mfa for grant in self.grants if self._in_active_context(grant))

    @property
    def mfa_satisfied(self) -> bool:
        return self.token.mfa_verified

    def effective_grants(self) -> tuple[Grant, ...]:
        contextual = tuple(grant for grant in self.grants if self._in_active_context(grant))
        if self.mfa_satisfied:
            return contextual
        return tuple(grant for grant in contextual if not grant.requires_mfa)

    def has_permission(
        self,
        permission: str,
        *,
        organization_id: uuid.UUID | None = None,
        region_id: uuid.UUID | None = None,
    ) -> bool:
        """True only when an explicit, currently effective grant covers the scope.

        A platform-scoped grant covers the permission everywhere; an organization
        grant covers only that organization; a region grant only that region.
        """
        for grant in self.effective_grants():
            if grant.permission != permission:
                continue
            if grant.scope_type == "platform":
                return True
            if grant.scope_type == "organization" and organization_id == grant.scope_id:
                return True
            if (
                grant.scope_type == "region"
                and region_id is not None
                and region_id == grant.scope_id
            ):
                return True
        return False

    def blocked_by_mfa(self, permission: str) -> bool:
        """True when the permission exists only behind a not-yet-verified second factor."""
        if self.mfa_satisfied:
            return False
        return any(
            g.permission == permission and g.requires_mfa and self._in_active_context(g)
            for g in self.grants
        )

    def capabilities(self) -> list[str]:
        return sorted({grant.permission for grant in self.effective_grants()})
