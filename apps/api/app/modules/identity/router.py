"""/auth endpoints (API_CONTRACTS §2.1) and the role catalogue (§10)."""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status

from app.core.envelope import Envelope, envelope
from app.core.errors import NotFound
from app.core.services import Services
from app.modules.identity import repository as repo
from app.modules.identity import service
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import (
    ActorDep,
    ServicesDep,
    extract_token,
    require_permission,
)
from app.modules.identity.schemas import (
    AccountCreated,
    AccountCreateRequest,
    ChallengeRequest,
    ChallengeView,
    EnrollRequest,
    EnrollView,
    MeView,
    PasswordChangeRequest,
    PasswordRecoveryRequest,
    PasswordResetRequest,
    PasswordStatus,
    PhoneUpdate,
    ProfileUpdate,
    RoleView,
    SessionCreateRequest,
    SessionEstablished,
    SessionView,
    StepUpState,
    VerifyRequest,
)

router = APIRouter(prefix="/auth", tags=["auth"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])


@router.post("/accounts", status_code=status.HTTP_202_ACCEPTED)
async def create_account(
    body: AccountCreateRequest, request: Request, services: ServicesDep
) -> Envelope[AccountCreated]:
    """Self-registration (mosque or ISP applicants). Confirmation is by email."""
    return envelope(await service.create_account(services, request, body))


@router.post("/password/recovery", status_code=status.HTTP_202_ACCEPTED)
async def request_password_recovery(
    body: PasswordRecoveryRequest, request: Request, services: ServicesDep
) -> Envelope[PasswordStatus]:
    """Email a recovery link. The answer is the same whether or not the account exists."""
    return envelope(await service.request_password_recovery(services, request, body))


@router.post("/password/reset")
async def reset_password(
    body: PasswordResetRequest, request: Request, services: ServicesDep
) -> Envelope[PasswordStatus]:
    """Set a new password with the token from the recovery link; ends every session."""
    return envelope(await service.reset_password(services, request, body))


@router.put("/me/password")
async def change_password(
    body: PasswordChangeRequest, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[PasswordStatus]:
    """The signed-in user changes their password; other sessions are ended."""
    return envelope(await service.change_password(services, request, actor, body))


@router.post("/session", status_code=status.HTTP_201_CREATED)
async def create_session(
    body: SessionCreateRequest, request: Request, response: Response, services: ServicesDep
) -> Envelope[SessionEstablished]:
    return envelope(await service.create_session(services, request, response, body))


@router.post("/session/refresh")
async def refresh_session(
    request: Request, response: Response, services: ServicesDep
) -> Envelope[SessionEstablished]:
    return envelope(await service.refresh_session(services, request, response))


@router.delete("/session", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(
    request: Request, response: Response, services: ServicesDep, actor: ActorDep
) -> Response:
    await service.end_session(services, request, response, actor)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.put("/session/organization/{organization_id}")
async def select_organization_context(
    organization_id: uuid.UUID, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[MeView]:
    """Select one active ISP organization for this authenticated session."""
    return envelope(
        await service.select_active_organization(services, request, actor, organization_id)
    )


@router.get("/me")
async def me(request: Request, services: ServicesDep, actor: ActorDep) -> Envelope[MeView]:
    token, _ = extract_token(request)
    return envelope(await service.build_me(services, actor, token))


@router.patch("/me/profile")
async def update_profile(
    body: ProfileUpdate, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[MeView]:
    token, _ = extract_token(request)
    return envelope(await service.update_profile(services, request, actor, token, body))


@router.put("/me/phone")
async def update_phone(
    body: PhoneUpdate, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[MeView]:
    """Own phone number, digits only. Mosque managers must set it (onboarding)."""
    token, _ = extract_token(request)
    return envelope(await service.update_phone(services, request, actor, token, body))


@router.get("/sessions")
async def list_sessions(services: ServicesDep, actor: ActorDep) -> Envelope[list[SessionView]]:
    return envelope(await service.list_sessions(services, actor))


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def revoke_session(
    session_id: uuid.UUID, request: Request, services: ServicesDep, actor: ActorDep
) -> Response:
    if not await service.revoke_own_session(services, request, actor, session_id):
        raise NotFound()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/step-up/challenge")
async def step_up_state(
    request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[StepUpState]:
    """Report the session's assurance level and the factors available for step-up.

    Creating a challenge changes state, so it is a separate POST.
    """
    return envelope(await service.step_up_state(services, request, actor))


@router.post("/step-up/challenge", status_code=status.HTTP_201_CREATED)
async def step_up_challenge(
    body: ChallengeRequest, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[ChallengeView]:
    return envelope(await service.start_challenge(services, request, actor, body.factor_id))


@router.post("/step-up/verify")
async def step_up_verify(
    body: VerifyRequest,
    request: Request,
    response: Response,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[SessionEstablished]:
    return envelope(
        await service.verify_challenge(
            services,
            request,
            response,
            actor,
            factor_id=body.factor_id,
            challenge_id=body.challenge_id,
            code=body.code,
        )
    )


@router.post("/mfa/factors", status_code=status.HTTP_201_CREATED)
async def enroll_factor(
    body: EnrollRequest, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[EnrollView]:
    return envelope(await service.enroll_totp(services, request, actor, body.friendly_name))


RoleReader = Annotated[Actor, Depends(require_permission("role.catalogue.read"))]


@admin_router.get("/roles")
async def list_roles(services: ServicesDep, actor: RoleReader) -> Envelope[list[RoleView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_roles_with_permissions(conn)
    return envelope(
        [
            RoleView(
                key=row["key"],
                name=row["name"],
                scope_type=row["scope_type"],
                requires_mfa=bool(row["requires_mfa"]),
                permissions=list(row["permissions"]),
            )
            for row in rows
        ]
    )


__all__ = ["Services", "admin_router", "router"]
