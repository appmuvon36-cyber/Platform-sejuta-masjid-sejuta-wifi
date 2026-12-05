"""FastAPI dependencies: authentication, permission checks and step-up."""

from __future__ import annotations

import time
import uuid
from collections.abc import Awaitable, Callable
from typing import Annotated, Any

from fastapi import Depends, Request

from app.core.csrf import CSRF_COOKIE, CSRF_HEADER, verify_origin, verify_token
from app.core.errors import AccountLocked, Forbidden, StepUpRequired, Unauthenticated
from app.core.rate_limit import GLOBAL_PER_IP
from app.core.request_context import get_request_id
from app.core.services import Services, get_services, user_agent_summary
from app.modules.audit.repository import AuditEntry, insert_event
from app.modules.identity import repository as repo
from app.modules.identity.actor import Actor

ACCESS_COOKIE = "__Secure-smsw-at"
REFRESH_COOKIE = "__Secure-smsw-rt"
_SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

ServicesDep = Annotated[Services, Depends(get_services)]


async def global_rate_limit(request: Request, services: ServicesDep) -> None:
    await services.limiter.hit(GLOBAL_PER_IP, services.client_ip(request))


def extract_token(request: Request) -> tuple[str | None, bool]:
    """Return (token, via_cookie). An Authorization header always wins."""
    header = request.headers.get("authorization")
    if header:
        scheme, _, value = header.partition(" ")
        if scheme.lower() != "bearer" or not value.strip():
            raise Unauthenticated()
        return value.strip(), False
    cookie = request.cookies.get(ACCESS_COOKIE)
    return (cookie, True) if cookie else (None, False)


def enforce_browser_csrf(request: Request, services: Services, actor: Actor) -> None:
    if request.method in _SAFE_METHODS or not actor.via_cookie:
        return
    verify_origin(request.headers.get("origin"), services.settings.cors_allowed_origins)
    verify_token(
        services.settings.csrf_secret.get_secret_value().encode(),
        actor.session_id,
        request.headers.get(CSRF_HEADER),
        request.cookies.get(CSRF_COOKIE),
    )


async def record_audit(
    services: Services, entry: AuditEntry, claims: dict[str, Any] | None = None
) -> None:
    """Write an audit event in its own transaction (used for denials and failures).

    ``claims`` must be the verified token claims whenever the entry names an
    actor: the database refuses audit rows whose actor differs from the claims.
    """
    async with services.db.transaction(claims) as conn:
        await insert_event(conn, entry)


async def resolve_actor(
    request: Request, services: Services, token: str, via_cookie: bool
) -> Actor:
    verified = await services.verifier.verify(token)
    async with services.db.transaction(verified.claims) as conn:
        profile = await repo.get_profile(conn, verified.subject)
        if profile is None:
            raise Forbidden("The account is not provisioned.", code="ACCOUNT_NOT_PROVISIONED")
        if profile.status == "suspended":
            raise AccountLocked("The account is suspended.")
        if profile.status != "active":
            raise Unauthenticated()
        active, active_organization_id = await repo.touch_session(
            conn,
            session_id=verified.session_id,
            profile_id=verified.subject,
            user_agent_summary=user_agent_summary(request),
            ip_hash=services.ip_hash(request),
        )
        if not active:
            raise Unauthenticated("The session has been revoked.", code="UNAUTHENTICATED")
        memberships = await repo.list_memberships(conn, profile.id)
        assignments = await repo.list_active_assignments(conn, profile.id)
        roles = sorted(
            {m.role for m in memberships if m.status == "active"} | {a.role for a in assignments}
        )
        permissions = await repo.role_permissions(conn, roles)

    return Actor(
        profile_id=profile.id,
        display_name=profile.display_name,
        status=profile.status,
        token=verified,
        via_cookie=via_cookie,
        memberships=tuple(memberships),
        assignments=tuple(assignments),
        grants=tuple(repo.build_grants(memberships, assignments, permissions)),
        active_organization_id=active_organization_id,
    )


async def current_actor(request: Request, services: ServicesDep) -> Actor:
    cached: Actor | None = getattr(request.state, "actor", None)
    if cached is not None:
        return cached
    token, via_cookie = extract_token(request)
    if token is None:
        raise Unauthenticated()
    actor = await resolve_actor(request, services, token, via_cookie)
    enforce_browser_csrf(request, services, actor)
    request.state.actor = actor
    return actor


ActorDep = Annotated[Actor, Depends(current_actor)]


def require_permission(permission: str) -> Callable[..., Awaitable[Actor]]:
    """Platform-scope permission gate for endpoints without a resource scope.

    Resource-scoped endpoints call ``actor.has_permission(..., organization_id=...)``
    in their service layer after loading the resource.
    """

    async def dependency(request: Request, actor: ActorDep, services: ServicesDep) -> Actor:
        await ensure_permission(services, request, actor, permission)
        return actor

    return dependency


async def ensure_permission(
    services: Services,
    request: Request,
    actor: Actor,
    permission: str,
    *,
    organization_id: uuid.UUID | None = None,
    region_id: uuid.UUID | None = None,
) -> None:
    """Resource-scoped permission gate; denials are audited like ``require_permission``."""
    if actor.has_permission(permission, organization_id=organization_id, region_id=region_id):
        return
    mfa_blocked = actor.blocked_by_mfa(permission)
    await record_audit(
        services,
        AuditEntry(
            action="authorization.denied",
            resource_type="permission",
            outcome="denied",
            reason_code="MFA_REQUIRED" if mfa_blocked else "PERMISSION_MISSING",
            request_id=get_request_id(),
            actor_profile_id=actor.profile_id,
            ip_hash=services.ip_hash(request),
            user_agent_summary=user_agent_summary(request),
            metadata={
                "permission": permission,
                "method": request.method,
                "route": request.url.path,
            },
        ),
        actor.token.claims,
    )
    if mfa_blocked:
        raise StepUpRequired(
            "Multi-factor authentication is required for this action.", code="MFA_REQUIRED"
        )
    raise Forbidden()


def require_recent_mfa(actor: Actor, max_age_seconds: int) -> None:
    """Step-up gate for sensitive operations: a second factor verified recently."""
    last = actor.token.last_mfa_at() if actor.mfa_satisfied else None
    if last is None or time.time() - last > max_age_seconds:
        raise StepUpRequired()
