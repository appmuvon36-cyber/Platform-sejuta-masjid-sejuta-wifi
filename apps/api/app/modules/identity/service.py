"""Session, MFA and step-up use cases.

Tokens issued by Supabase Auth are kept in HttpOnly cookies and never exposed
to page JavaScript. Every security-relevant outcome is written to the audit
trail with the actor, action, outcome, reason and request ID.
"""

from __future__ import annotations

import contextlib
import uuid
from collections.abc import Mapping
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import Request, Response

from app.core import csrf
from app.core.errors import AppError, Forbidden, Unauthenticated, ValidationFailed
from app.core.notices import MANAGER_NOTICE_CODE, NOTICE_LOCALE
from app.core.rate_limit import (
    ACCOUNT_CREATE_PER_IP,
    MFA_CHALLENGE_PER_ACTOR,
    MFA_ENROLL_PER_ACTOR,
    MFA_VERIFY_PER_ACTOR,
    PASSWORD_CHANGE_PER_ACTOR,
    PASSWORD_RECOVERY_PER_ACCOUNT,
    PASSWORD_RECOVERY_PER_IP,
    PASSWORD_RESET_PER_IP,
    SESSION_CREATE_PER_ACCOUNT,
    SESSION_CREATE_PER_IP,
    SESSION_REFRESH_PER_IP,
)
from app.core.request_context import get_request_id
from app.core.services import Services, user_agent_summary
from app.modules.audit.repository import AuditEntry, Outcome, insert_event
from app.modules.identity import repository as repo
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import (
    ACCESS_COOKIE,
    REFRESH_COOKIE,
    extract_token,
    record_audit,
    require_recent_mfa,
    resolve_actor,
)
from app.modules.identity.schemas import (
    AccountCreated,
    AccountCreateRequest,
    ActorView,
    ChallengeView,
    EnrollView,
    FactorView,
    MembershipView,
    MeView,
    MfaStatus,
    PasswordChangeRequest,
    PasswordRecoveryRequest,
    PasswordResetRequest,
    PasswordStatus,
    PhoneUpdate,
    ProfileUpdate,
    RoleAssignmentView,
    SessionCreateRequest,
    SessionEstablished,
    SessionView,
    StepUpState,
)
from app.modules.identity.supabase_auth import AuthTokens

REFRESH_TTL_STANDARD = timedelta(days=7)
REFRESH_TTL_PRIVILEGED = timedelta(hours=12)


def _entry(
    services: Services,
    request: Request,
    *,
    action: str,
    outcome: Outcome,
    actor_id: uuid.UUID | None,
    resource_type: str = "session",
    resource_id: uuid.UUID | None = None,
    reason: str | None = None,
) -> AuditEntry:
    return AuditEntry(
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        outcome=outcome,
        reason_code=reason,
        request_id=get_request_id(),
        actor_profile_id=actor_id,
        ip_hash=services.ip_hash(request),
        user_agent_summary=user_agent_summary(request),
    )


def _set_session_cookies(
    response: Response, services: Services, tokens: AuthTokens, actor: Actor
) -> str:
    refresh_ttl = REFRESH_TTL_PRIVILEGED if actor.mfa_required else REFRESH_TTL_STANDARD
    response.set_cookie(
        ACCESS_COOKIE,
        tokens.access_token,
        max_age=tokens.expires_in,
        path="/api/v1",
        secure=True,
        httponly=True,
        samesite="lax",
    )
    response.set_cookie(
        REFRESH_COOKIE,
        tokens.refresh_token,
        max_age=int(refresh_ttl.total_seconds()),
        path="/api/v1/auth/session",
        secure=True,
        httponly=True,
        samesite="strict",
    )
    token = csrf.issue_token(
        services.settings.csrf_secret.get_secret_value().encode(), actor.session_id
    )
    response.set_cookie(
        csrf.CSRF_COOKIE,
        token,
        max_age=int(refresh_ttl.total_seconds()),
        path="/",
        secure=True,
        httponly=False,  # read by the web app and echoed in the X-CSRF-Token header
        samesite="strict",
    )
    return token


def clear_session_cookies(response: Response) -> None:
    response.delete_cookie(
        ACCESS_COOKIE, path="/api/v1", secure=True, httponly=True, samesite="lax"
    )
    response.delete_cookie(
        REFRESH_COOKIE, path="/api/v1/auth/session", secure=True, httponly=True, samesite="strict"
    )
    response.delete_cookie(csrf.CSRF_COOKIE, path="/", secure=True, samesite="strict")


def _claim_str(claims: dict[str, object], name: str) -> str | None:
    value = claims.get(name)
    return value if isinstance(value, str) and value else None


async def build_me(services: Services, actor: Actor, access_token: str | None) -> MeView:
    verified_factor_count: int | None = None
    if actor.mfa_required and not actor.mfa_satisfied and access_token:
        factors = await services.supabase_auth.list_factors(access_token)
        verified_factor_count = sum(1 for f in factors if f.status == "verified")
    return MeView(
        actor=ActorView(
            id=actor.profile_id,
            email=_claim_str(actor.token.claims, "email"),
            display_name=actor.display_name,
            phone_number=actor.phone_number,
            status=actor.status,
            active_organization_id=actor.active_organization_id,
        ),
        memberships=[
            MembershipView(
                organization_id=m.organization_id,
                organization_type=m.organization_type,
                organization_name=m.organization_name,
                organization_status=m.organization_status,
                role=m.role,
                status=m.status,
            )
            for m in actor.memberships
        ],
        role_assignments=[RoleAssignmentView(role=a.role) for a in actor.assignments],
        capabilities=actor.capabilities(),
        mfa=MfaStatus(
            required=actor.mfa_required,
            satisfied=actor.mfa_satisfied,
            verified_factor_count=verified_factor_count,
        ),
    )


async def _establish(
    services: Services,
    request: Request,
    response: Response,
    tokens: AuthTokens,
    *,
    action: str,
    redirect_to: str | None = None,
) -> SessionEstablished:
    actor = await resolve_actor(request, services, tokens.access_token, via_cookie=True)
    async with services.db.transaction(actor.token.claims) as conn:
        if actor.display_name is None:
            name = _registered_name(actor.token.claims)
            if name is not None:
                await conn.execute(
                    "update app.profiles set display_name = %s"
                    " where id = %s and display_name is null",
                    (name, actor.profile_id),
                )
                actor = replace(actor, display_name=name)
        await insert_event(
            conn,
            _entry(
                services,
                request,
                action=action,
                outcome="success",
                actor_id=actor.profile_id,
                resource_id=actor.session_id,
                reason="AAL2" if actor.mfa_satisfied else "AAL1",
            ),
        )
    csrf_token = _set_session_cookies(response, services, tokens, actor)
    return SessionEstablished(
        me=await build_me(services, actor, tokens.access_token),
        csrf_token=csrf_token,
        access_expires_at=datetime.fromtimestamp(actor.token.expires_at, UTC),
        redirect_to=redirect_to,
    )


def _registered_name(claims: Mapping[str, Any]) -> str | None:
    """The name given at registration (Supabase user metadata), if usable."""
    metadata = claims.get("user_metadata")
    raw = metadata.get("display_name") if isinstance(metadata, dict) else None
    if not isinstance(raw, str):
        return None
    name = " ".join(raw.split())
    return name if 2 <= len(name) <= 120 else None


async def create_account(
    services: Services, request: Request, body: AccountCreateRequest
) -> AccountCreated:
    csrf.verify_origin(request.headers.get("origin"), services.settings.cors_allowed_origins)
    if body.password_confirmation != body.password:
        raise ValidationFailed(
            "The password confirmation does not match.",
            details=[{"field": "password_confirmation", "reason": "PASSWORD_MISMATCH"}],
        )
    await services.limiter.hit(ACCOUNT_CREATE_PER_IP, services.client_ip(request))
    await services.supabase_auth.sign_up(
        str(body.email).lower(), body.password, " ".join(body.display_name.split())
    )
    await record_audit(
        services,
        AuditEntry(
            action="identity.account.create",
            resource_type="account",
            outcome="success",
            request_id=get_request_id(),
            ip_hash=services.ip_hash(request),
            user_agent_summary=user_agent_summary(request),
        ),
    )
    return AccountCreated(
        status="confirmation_pending",
        message="Periksa email Anda untuk mengonfirmasi akun, lalu masuk.",
    )


async def create_session(
    services: Services, request: Request, response: Response, body: SessionCreateRequest
) -> SessionEstablished:
    csrf.verify_origin(request.headers.get("origin"), services.settings.cors_allowed_origins)
    await services.limiter.hit(SESSION_CREATE_PER_IP, services.client_ip(request))
    await services.limiter.hit(SESSION_CREATE_PER_ACCOUNT, str(body.email).lower())
    try:
        tokens = await services.supabase_auth.password_grant(str(body.email), body.password)
    except AppError as exc:
        await record_audit(
            services,
            _entry(
                services,
                request,
                action="auth.session.create",
                outcome="failure",
                actor_id=None,
                reason=exc.code,
            ),
        )
        raise
    try:
        return await _establish(
            services,
            request,
            response,
            tokens,
            action="auth.session.create",
            redirect_to=body.redirect_to,
        )
    except AppError as exc:
        # Credentials were valid but the account may not use the platform (not
        # provisioned, suspended, closed): end the identity-provider session so no
        # usable token survives, and record why.
        await record_audit(
            services,
            _entry(
                services,
                request,
                action="auth.session.create",
                outcome="denied",
                actor_id=None,
                reason=exc.code,
            ),
        )
        with contextlib.suppress(AppError):
            await services.supabase_auth.logout(tokens.access_token)
        raise


async def refresh_session(
    services: Services, request: Request, response: Response
) -> SessionEstablished:
    csrf.verify_origin(request.headers.get("origin"), services.settings.cors_allowed_origins)
    await services.limiter.hit(SESSION_REFRESH_PER_IP, services.client_ip(request))
    refresh_token = request.cookies.get(REFRESH_COOKIE)
    if not refresh_token or len(refresh_token) > 512:
        raise Unauthenticated()
    tokens = await services.supabase_auth.refresh(refresh_token)
    return await _establish(services, request, response, tokens, action="auth.session.refresh")


async def end_session(
    services: Services, request: Request, response: Response, actor: Actor
) -> None:
    access_token, _ = extract_token(request)
    async with services.db.transaction(actor.token.claims) as conn:
        await repo.revoke_session(
            conn, session_id=actor.session_id, profile_id=actor.profile_id, reason="logout"
        )
        await insert_event(
            conn,
            _entry(
                services,
                request,
                action="auth.session.revoke",
                outcome="success",
                actor_id=actor.profile_id,
                resource_id=actor.session_id,
                reason="LOGOUT",
            ),
        )
    if access_token:
        # The session row is already revoked, so the token is unusable here even
        # if the identity provider cannot be reached.
        with contextlib.suppress(AppError):
            await services.supabase_auth.logout(access_token)
    clear_session_cookies(response)


async def select_active_organization(
    services: Services,
    request: Request,
    actor: Actor,
    organization_id: uuid.UUID,
) -> MeView:
    """Bind this session to one active ISP organization and return refreshed actor context."""
    async with services.db.transaction(actor.token.claims) as conn:
        selected = await repo.set_active_organization(conn, organization_id=organization_id)
        if selected:
            await insert_event(
                conn,
                AuditEntry(
                    action="auth.organization_context.select",
                    resource_type="organization",
                    resource_id=organization_id,
                    actor_profile_id=actor.profile_id,
                    actor_organization_id=organization_id,
                    outcome="success",
                    request_id=get_request_id(),
                    ip_hash=services.ip_hash(request),
                    user_agent_summary=user_agent_summary(request),
                    metadata={
                        "previous_organization_id": (
                            str(actor.active_organization_id)
                            if actor.active_organization_id
                            else None
                        )
                    },
                ),
            )
    if not selected:
        await record_audit(
            services,
            AuditEntry(
                action="auth.organization_context.select",
                resource_type="organization",
                resource_id=organization_id,
                actor_profile_id=actor.profile_id,
                outcome="denied",
                reason_code="ORGANIZATION_CONTEXT_INVALID",
                request_id=get_request_id(),
                ip_hash=services.ip_hash(request),
                user_agent_summary=user_agent_summary(request),
            ),
            actor.token.claims,
        )
        raise Forbidden(
            "The selected organization is not an active ISP membership.",
            code="ORGANIZATION_CONTEXT_INVALID",
        )
    token = _require_token(request)
    refreshed = await resolve_actor(request, services, token, via_cookie=actor.via_cookie)
    return await build_me(services, refreshed, token)


async def list_sessions(services: Services, actor: Actor) -> list[SessionView]:
    async with services.db.transaction(actor.token.claims) as conn:
        records = await repo.list_sessions(conn, actor.profile_id)
    return [
        SessionView(
            session_id=r.session_id,
            created_at=r.created_at,
            last_seen_at=r.last_seen_at,
            user_agent_summary=r.user_agent_summary,
            current=r.session_id == actor.session_id,
        )
        for r in records
    ]


async def revoke_own_session(
    services: Services, request: Request, actor: Actor, session_id: uuid.UUID
) -> bool:
    async with services.db.transaction(actor.token.claims) as conn:
        revoked = await repo.revoke_session(
            conn, session_id=session_id, profile_id=actor.profile_id, reason="revoked_by_owner"
        )
        await insert_event(
            conn,
            _entry(
                services,
                request,
                action="auth.session.revoke",
                outcome="success" if revoked else "failure",
                actor_id=actor.profile_id,
                resource_id=session_id,
                reason="OWNER" if revoked else "NOT_FOUND",
            ),
        )
    return revoked


def _require_token(request: Request) -> str:
    token, _ = extract_token(request)
    if not token:
        raise Unauthenticated()
    return token


async def step_up_state(services: Services, request: Request, actor: Actor) -> StepUpState:
    factors = await services.supabase_auth.list_factors(_require_token(request))
    last = actor.token.last_mfa_at() if actor.mfa_satisfied else None
    last_dt = datetime.fromtimestamp(last, UTC) if last else None
    fresh_until = (
        last_dt + timedelta(seconds=services.settings.step_up_max_age_seconds) if last_dt else None
    )
    return StepUpState(
        aal="aal2" if actor.mfa_satisfied else "aal1",
        last_verified_at=last_dt,
        fresh_until=fresh_until,
        factors=[
            FactorView(
                id=f.id, factor_type=f.factor_type, status=f.status, friendly_name=f.friendly_name
            )
            for f in factors
            if f.factor_type == "totp"
        ],
    )


async def start_challenge(
    services: Services, request: Request, actor: Actor, factor_id: uuid.UUID
) -> ChallengeView:
    await services.limiter.hit(MFA_CHALLENGE_PER_ACTOR, str(actor.profile_id))
    challenge = await services.supabase_auth.challenge(_require_token(request), factor_id)
    return ChallengeView(
        challenge_id=challenge.id, expires_at=datetime.fromtimestamp(challenge.expires_at, UTC)
    )


async def verify_challenge(
    services: Services,
    request: Request,
    response: Response,
    actor: Actor,
    *,
    factor_id: uuid.UUID,
    challenge_id: uuid.UUID,
    code: str,
) -> SessionEstablished:
    await services.limiter.hit(MFA_VERIFY_PER_ACTOR, str(actor.profile_id))
    try:
        tokens = await services.supabase_auth.verify(
            _require_token(request), factor_id, challenge_id, code
        )
    except AppError as exc:
        await record_audit(
            services,
            _entry(
                services,
                request,
                action="auth.mfa.verify",
                outcome="failure",
                actor_id=actor.profile_id,
                resource_type="mfa_factor",
                resource_id=factor_id,
                reason=exc.code,
            ),
            actor.token.claims,
        )
        raise
    return await _establish(services, request, response, tokens, action="auth.mfa.verify")


async def enroll_totp(
    services: Services, request: Request, actor: Actor, friendly_name: str
) -> EnrollView:
    await services.limiter.hit(MFA_ENROLL_PER_ACTOR, str(actor.profile_id))
    enrollment = await services.supabase_auth.enroll_totp(
        _require_token(request), friendly_name, services.settings.mfa_issuer
    )
    async with services.db.transaction(actor.token.claims) as conn:
        await insert_event(
            conn,
            _entry(
                services,
                request,
                action="auth.mfa.enroll",
                outcome="success",
                actor_id=actor.profile_id,
                resource_type="mfa_factor",
                resource_id=enrollment.factor_id,
                reason="TOTP_PENDING_VERIFICATION",
            ),
        )
    return EnrollView(
        factor_id=enrollment.factor_id,
        qr_code_svg=enrollment.qr_code_svg,
        secret=enrollment.secret,
        uri=enrollment.uri,
    )


async def update_profile(
    services: Services,
    request: Request,
    actor: Actor,
    access_token: str | None,
    body: ProfileUpdate,
) -> MeView:
    """The signed-in user changes their own display name (audited)."""
    name = " ".join(body.display_name.split())
    async with services.db.transaction(actor.token.claims) as conn:
        await conn.execute(
            "update app.profiles set display_name = %s where id = %s", (name, actor.profile_id)
        )
        await insert_event(
            conn,
            _entry(
                services,
                request,
                action="identity.profile.update",
                outcome="success",
                actor_id=actor.profile_id,
                resource_type="profile",
                resource_id=actor.profile_id,
            ),
        )
    return await build_me(services, replace(actor, display_name=name), access_token)


async def update_phone(
    services: Services,
    request: Request,
    actor: Actor,
    access_token: str | None,
    body: PhoneUpdate,
) -> MeView:
    """The signed-in user sets their own phone number (audited, no OTP)."""
    async with services.db.transaction(actor.token.claims) as conn:
        cursor = await conn.execute(
            "select id from privacy.consent_notices"
            " where notice_code = %s and version = %s and locale = %s"
            "   and effective_at <= now() and retired_at is null",
            (MANAGER_NOTICE_CODE, body.privacy_notice_version, NOTICE_LOCALE),
        )
        notice = await cursor.fetchone()
        if notice is None:
            raise ValidationFailed(
                "The privacy notice version is not current.",
                code="NOTICE_VERSION_INVALID",
                details=[{"field": "privacy_notice_version", "reason": "NOTICE_VERSION_INVALID"}],
            )
        await conn.execute(
            "update app.profiles set phone_number = %s where id = %s",
            (body.phone_number, actor.profile_id),
        )
        entry = _entry(
            services,
            request,
            action="identity.profile.phone_update",
            outcome="success",
            actor_id=actor.profile_id,
            resource_type="profile",
            resource_id=actor.profile_id,
        )
        metadata = {
            "notice_code": MANAGER_NOTICE_CODE,
            "notice_version": body.privacy_notice_version,
            "notice_id": str(notice["id"]),
        }
        await insert_event(conn, replace(entry, metadata=metadata))
    return await build_me(services, replace(actor, phone_number=body.phone_number), access_token)


# --- password recovery and change -----------------------------------------------

RECOVERY_PATH = "/atur-ulang-sandi"


def _require_confirmation(password: str, confirmation: str) -> None:
    if confirmation != password:
        raise ValidationFailed(
            "The password confirmation does not match.",
            details=[{"field": "password_confirmation", "reason": "PASSWORD_MISMATCH"}],
        )


def _recovery_redirect(services: Services, request: Request) -> str:
    """The recovery page on the web origin that made the request.

    ``verify_origin`` has already accepted the Origin header, so it is one of
    the configured CORS origins; requests without one use the first origin.
    """
    allowed = services.settings.cors_allowed_origins
    origin = request.headers.get("origin")
    base = origin if origin in allowed else allowed[0]
    return f"{base}{RECOVERY_PATH}"


async def request_password_recovery(
    services: Services, request: Request, body: PasswordRecoveryRequest
) -> PasswordStatus:
    csrf.verify_origin(request.headers.get("origin"), services.settings.cors_allowed_origins)
    email = str(body.email).lower()
    await services.limiter.hit(PASSWORD_RECOVERY_PER_IP, services.client_ip(request))
    await services.limiter.hit(PASSWORD_RECOVERY_PER_ACCOUNT, email)
    await services.supabase_auth.recover(email, _recovery_redirect(services, request))
    await record_audit(
        services,
        AuditEntry(
            action="identity.password.recovery_request",
            resource_type="account",
            outcome="success",
            request_id=get_request_id(),
            ip_hash=services.ip_hash(request),
            user_agent_summary=user_agent_summary(request),
        ),
    )
    return PasswordStatus(
        status="recovery_requested",
        message="Jika email terdaftar, tautan atur ulang kata sandi telah dikirim.",
    )


async def reset_password(
    services: Services, request: Request, body: PasswordResetRequest
) -> PasswordStatus:
    """Set a new password with the token from the recovery email link.

    Only a token minted by the recovery link (amr method ``recovery``) is
    accepted, so an ordinary session token cannot skip the current password.
    Every session of the account is ended afterwards.
    """
    csrf.verify_origin(request.headers.get("origin"), services.settings.cors_allowed_origins)
    _require_confirmation(body.password, body.password_confirmation)
    await services.limiter.hit(PASSWORD_RESET_PER_IP, services.client_ip(request))
    try:
        verified = await services.verifier.verify(body.recovery_token)
    except AppError as exc:
        raise Unauthenticated("The recovery link is invalid or expired.") from exc
    if not any(m.method == "recovery" for m in verified.amr):
        raise Unauthenticated("The recovery link is invalid or expired.")

    await services.supabase_auth.update_password(body.recovery_token, body.password)
    async with services.db.transaction(verified.claims) as conn:
        profile = await repo.get_profile(conn, verified.subject)
        if profile is not None:
            await repo.revoke_other_sessions(
                conn, profile_id=profile.id, keep_session_id=None, reason="password_reset"
            )
            await insert_event(
                conn,
                _entry(
                    services,
                    request,
                    action="identity.password.reset",
                    outcome="success",
                    actor_id=profile.id,
                    resource_type="account",
                    resource_id=profile.id,
                ),
            )
    with contextlib.suppress(AppError):
        await services.supabase_auth.logout_all(body.recovery_token, keep_current=False)
    return PasswordStatus(
        status="password_updated",
        message="Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru.",
    )


async def change_password(
    services: Services, request: Request, actor: Actor, body: PasswordChangeRequest
) -> PasswordStatus:
    """The signed-in user replaces their password after proving the current one.

    Roles that require MFA also need a recent step-up. Other sessions of the
    account are ended; the current one stays signed in.
    """
    _require_confirmation(body.password, body.password_confirmation)
    if actor.mfa_required:
        require_recent_mfa(actor, services.settings.step_up_max_age_seconds)
    await services.limiter.hit(PASSWORD_CHANGE_PER_ACTOR, str(actor.profile_id))
    email = _claim_str(actor.token.claims, "email")
    access_token, _ = extract_token(request)
    if email is None or access_token is None:
        raise Unauthenticated()

    try:
        probe = await services.supabase_auth.password_grant(email, body.current_password)
    except Unauthenticated as exc:
        await record_audit(
            services,
            _entry(
                services,
                request,
                action="identity.password.change",
                outcome="failure",
                actor_id=actor.profile_id,
                resource_type="account",
                resource_id=actor.profile_id,
                reason="INVALID_CURRENT_PASSWORD",
            ),
            actor.token.claims,
        )
        raise ValidationFailed(
            "The current password is incorrect.",
            details=[{"field": "current_password", "reason": "INVALID_CREDENTIALS"}],
        ) from exc
    # The check above opened a provider session of its own; close it at once.
    with contextlib.suppress(AppError):
        await services.supabase_auth.logout(probe.access_token)

    await services.supabase_auth.update_password(access_token, body.password)
    async with services.db.transaction(actor.token.claims) as conn:
        await repo.revoke_other_sessions(
            conn,
            profile_id=actor.profile_id,
            keep_session_id=actor.session_id,
            reason="password_change",
        )
        await insert_event(
            conn,
            _entry(
                services,
                request,
                action="identity.password.change",
                outcome="success",
                actor_id=actor.profile_id,
                resource_type="account",
                resource_id=actor.profile_id,
            ),
        )
    with contextlib.suppress(AppError):
        await services.supabase_auth.logout_all(access_token, keep_current=True)
    return PasswordStatus(
        status="password_updated",
        message="Kata sandi berhasil diubah. Sesi di perangkat lain telah diakhiri.",
    )
