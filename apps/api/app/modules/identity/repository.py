"""SQL for identity, memberships, grants and session metadata.

All statements are constants with bound parameters (no string building).
Table and column names follow DATABASE_SCHEMA_v1.1 §5 and the
``infra/supabase/migrations`` produced for it.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Literal, cast

from psycopg import AsyncConnection

from app.core.database import Row
from app.modules.identity.actor import Grant, Membership, RoleAssignment

_GRANTING_ORG = frozenset({"pending", "approved"})


@dataclass(frozen=True, slots=True)
class ProfileRecord:
    id: uuid.UUID
    display_name: str | None
    status: str


@dataclass(frozen=True, slots=True)
class SessionRecord:
    session_id: uuid.UUID
    created_at: datetime
    last_seen_at: datetime
    user_agent_summary: str | None
    revoked_at: datetime | None


async def touch_session(
    conn: AsyncConnection[Row],
    *,
    session_id: uuid.UUID,
    profile_id: uuid.UUID,
    user_agent_summary: str | None,
    ip_hash: str,
) -> tuple[bool, uuid.UUID | None]:
    """Refresh a session and resolve its single ISP organization context.

    A sole active ISP membership is selected deterministically. Multiple
    memberships require an explicit session-context selection; none are merged.
    """
    cursor = await conn.execute(
        "insert into app.user_sessions"
        " (session_id, profile_id, created_at, last_seen_at, user_agent_summary, ip_hash)"
        " values (%s, %s, now(), now(), %s, %s)"
        " on conflict (session_id) do update"
        "   set last_seen_at = now()"
        "   where app.user_sessions.profile_id = excluded.profile_id"
        " returning revoked_at, active_organization_id",
        (session_id, profile_id, user_agent_summary, ip_hash),
    )
    row = await cursor.fetchone()
    if row is None or row["revoked_at"] is not None:
        return False, None

    cursor = await conn.execute(
        "select app.resolve_session_organization() as active_organization_id"
    )
    context = await cursor.fetchone()
    return True, context["active_organization_id"] if context else None


async def set_active_organization(
    conn: AsyncConnection[Row], *, organization_id: uuid.UUID
) -> bool:
    """Select an active ISP organization only when this profile is its active member."""
    cursor = await conn.execute(
        "select app.set_session_organization(%s) as selected",
        (organization_id,),
    )
    row = await cursor.fetchone()
    return bool(row and row["selected"])


async def get_profile(conn: AsyncConnection[Row], profile_id: uuid.UUID) -> ProfileRecord | None:
    cursor = await conn.execute(
        "select id, display_name, status from app.profiles where id = %s", (profile_id,)
    )
    row = await cursor.fetchone()
    if row is None:
        return None
    return ProfileRecord(id=row["id"], display_name=row["display_name"], status=row["status"])


async def list_memberships(conn: AsyncConnection[Row], profile_id: uuid.UUID) -> list[Membership]:
    cursor = await conn.execute(
        "select m.id as membership_id, m.organization_id, o.organization_type,"
        "       o.display_name as organization_name, o.status as organization_status,"
        "       r.key as role, m.status"
        "  from app.organization_members m"
        "  join app.organizations o on o.id = m.organization_id"
        "  join app.roles r on r.id = m.role_id"
        " where m.profile_id = %s and m.status in ('invited', 'active', 'suspended')"
        " order by o.display_name",
        (profile_id,),
    )
    return [
        Membership(
            membership_id=row["membership_id"],
            organization_id=row["organization_id"],
            organization_type=row["organization_type"],
            organization_name=row["organization_name"],
            organization_status=row["organization_status"],
            role=row["role"],
            status=row["status"],
        )
        for row in await cursor.fetchall()
    ]


async def list_active_assignments(
    conn: AsyncConnection[Row], profile_id: uuid.UUID
) -> list[RoleAssignment]:
    cursor = await conn.execute(
        "select a.id as assignment_id, r.key as role, a.scope_type, a.scope_id, r.requires_mfa"
        "  from app.role_assignments a"
        "  join app.roles r on r.id = a.role_id"
        " where a.profile_id = %s"
        "   and a.revoked_at is null"
        "   and a.valid_from <= now()"
        "   and (a.expires_at is null or a.expires_at > now())",
        (profile_id,),
    )
    return [
        RoleAssignment(
            assignment_id=row["assignment_id"],
            role=row["role"],
            scope_type=cast(Literal["platform", "region"], row["scope_type"]),
            scope_id=row["scope_id"],
            requires_mfa=bool(row["requires_mfa"]),
        )
        for row in await cursor.fetchall()
    ]


async def role_permissions(
    conn: AsyncConnection[Row], role_keys: list[str]
) -> list[tuple[str, str, bool]]:
    """(role_key, permission_key, requires_mfa) for the given roles."""
    if not role_keys:
        return []
    cursor = await conn.execute(
        "select r.key as role, p.key as permission, r.requires_mfa"
        "  from app.role_permissions rp"
        "  join app.roles r on r.id = rp.role_id"
        "  join app.permissions p on p.id = rp.permission_id"
        " where r.key = any(%s)",
        (role_keys,),
    )
    return [
        (row["role"], row["permission"], bool(row["requires_mfa"]))
        for row in await cursor.fetchall()
    ]


def build_grants(
    memberships: list[Membership],
    assignments: list[RoleAssignment],
    permissions: list[tuple[str, str, bool]],
) -> list[Grant]:
    by_role: dict[str, list[tuple[str, bool]]] = {}
    for role, permission, requires_mfa in permissions:
        by_role.setdefault(role, []).append((permission, requires_mfa))

    grants: list[Grant] = []
    for membership in memberships:
        # Same rule as app.has_org_permission: an active membership of a pending
        # (applicant) or approved organization. Suspended/rejected confer nothing.
        if membership.status != "active" or membership.organization_status not in _GRANTING_ORG:
            continue
        for permission, requires_mfa in by_role.get(membership.role, []):
            grants.append(
                Grant(
                    permission=permission,
                    role=membership.role,
                    scope_type="organization",
                    scope_id=membership.organization_id,
                    requires_mfa=requires_mfa,
                )
            )
    for assignment in assignments:
        for permission, requires_mfa in by_role.get(assignment.role, []):
            grants.append(
                Grant(
                    permission=permission,
                    role=assignment.role,
                    scope_type=assignment.scope_type,
                    scope_id=assignment.scope_id,
                    requires_mfa=requires_mfa or assignment.requires_mfa,
                )
            )
    return grants


async def list_sessions(conn: AsyncConnection[Row], profile_id: uuid.UUID) -> list[SessionRecord]:
    cursor = await conn.execute(
        "select session_id, created_at, last_seen_at, user_agent_summary, revoked_at"
        "  from app.user_sessions"
        " where profile_id = %s and revoked_at is null"
        " order by last_seen_at desc"
        " limit 100",
        (profile_id,),
    )
    return [
        SessionRecord(
            session_id=row["session_id"],
            created_at=row["created_at"],
            last_seen_at=row["last_seen_at"],
            user_agent_summary=row["user_agent_summary"],
            revoked_at=row["revoked_at"],
        )
        for row in await cursor.fetchall()
    ]


async def revoke_session(
    conn: AsyncConnection[Row], *, session_id: uuid.UUID, profile_id: uuid.UUID, reason: str
) -> bool:
    cursor = await conn.execute(
        "update app.user_sessions"
        "   set revoked_at = now(), revoked_reason = %s"
        " where session_id = %s and profile_id = %s and revoked_at is null",
        (reason, session_id, profile_id),
    )
    return cursor.rowcount == 1


async def revoke_other_sessions(
    conn: AsyncConnection[Row],
    *,
    profile_id: uuid.UUID,
    keep_session_id: uuid.UUID | None,
    reason: str,
) -> int:
    """Revoke every active session of the profile except ``keep_session_id``."""
    cursor = await conn.execute(
        "update app.user_sessions"
        "   set revoked_at = now(), revoked_reason = %s"
        " where profile_id = %s and revoked_at is null"
        "   and (%s::uuid is null or session_id <> %s::uuid)",
        (reason, profile_id, keep_session_id, keep_session_id),
    )
    return cursor.rowcount


async def list_roles_with_permissions(conn: AsyncConnection[Row]) -> list[Row]:
    cursor = await conn.execute(
        "select r.key, r.name, r.scope_type, r.requires_mfa,"
        "       coalesce(array_agg(p.key order by p.key)"
        "                filter (where p.key is not null), '{}') as permissions"
        "  from app.roles r"
        "  left join app.role_permissions rp on rp.role_id = r.id"
        "  left join app.permissions p on p.id = rp.permission_id"
        " group by r.key, r.name, r.scope_type, r.requires_mfa"
        " order by r.key"
    )
    return list(await cursor.fetchall())
