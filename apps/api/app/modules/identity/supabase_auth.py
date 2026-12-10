"""Server-side client for the Supabase Auth (GoTrue) REST API.

The browser never talks to Supabase directly: FastAPI performs the password
grant, refresh, logout and MFA calls and keeps tokens in HttpOnly cookies.
Every outbound URL is built from the configured project URL plus a constant
path; the only variable path segment (factor ID) is a validated UUID, so a
caller cannot steer requests elsewhere (SSRF / URL injection).
"""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from typing import Any

import httpx

from app.core.errors import (
    AccountLocked,
    AppError,
    Forbidden,
    RateLimited,
    Unauthenticated,
    UpstreamError,
    ValidationFailed,
)

logger = logging.getLogger("smsw.supabase_auth")


@dataclass(frozen=True, slots=True)
class AuthTokens:
    access_token: str
    refresh_token: str
    expires_in: int


@dataclass(frozen=True, slots=True)
class MfaFactor:
    id: uuid.UUID
    factor_type: str
    status: str
    friendly_name: str | None


@dataclass(frozen=True, slots=True)
class TotpEnrollment:
    factor_id: uuid.UUID
    qr_code_svg: str
    secret: str
    uri: str


@dataclass(frozen=True, slots=True)
class MfaChallenge:
    id: uuid.UUID
    expires_at: int


class SupabaseAuthClient:
    def __init__(self, base_url: str, publishable_key: str, http: httpx.AsyncClient) -> None:
        self._base = f"{base_url.rstrip('/')}/auth/v1"
        self._key = publishable_key
        self._http = http

    def _headers(self, access_token: str | None = None) -> dict[str, str]:
        headers = {"apikey": self._key, "content-type": "application/json"}
        if access_token:
            headers["authorization"] = f"Bearer {access_token}"
        return headers

    async def _call(
        self,
        method: str,
        path: str,
        *,
        access_token: str | None = None,
        params: dict[str, str] | None = None,
        json: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        try:
            response = await self._http.request(
                method,
                f"{self._base}{path}",
                params=params,
                json=json,
                headers=self._headers(access_token),
                timeout=10.0,
            )
        except httpx.HTTPError as exc:
            logger.warning("supabase auth unreachable", extra={"error_type": type(exc).__name__})
            raise UpstreamError("The identity provider is unavailable.") from exc

        if response.status_code >= 400:
            raise _map_error(response)
        if response.status_code == 204 or not response.content:
            return {}
        try:
            body = response.json()
        except ValueError as exc:
            raise UpstreamError() from exc
        if not isinstance(body, dict):
            raise UpstreamError()
        return body

    async def password_grant(self, email: str, password: str) -> AuthTokens:
        body = await self._call(
            "POST",
            "/token",
            params={"grant_type": "password"},
            json={"email": email, "password": password},
        )
        return _tokens(body)

    async def sign_up(self, email: str, password: str, display_name: str) -> None:
        """Create an account; Supabase sends the confirmation email itself.

        An already registered address is reported exactly like a new one, so
        the endpoint cannot be used to discover who has an account.
        """
        try:
            await self._call(
                "POST",
                "/signup",
                json={
                    "email": email,
                    "password": password,
                    # Copied to the platform profile at first sign-in.
                    "data": {"display_name": display_name},
                },
            )
        except _SignUpExists:
            return

    async def refresh(self, refresh_token: str) -> AuthTokens:
        body = await self._call(
            "POST",
            "/token",
            params={"grant_type": "refresh_token"},
            json={"refresh_token": refresh_token},
        )
        return _tokens(body)

    async def logout(self, access_token: str) -> None:
        await self._call("POST", "/logout", access_token=access_token, params={"scope": "local"})

    async def recover(self, email: str, redirect_to: str) -> None:
        """Ask Supabase to email a password recovery link.

        Supabase answers the same way whether or not the address has an
        account, so the endpoint cannot be used to discover accounts.
        """
        await self._call(
            "POST", "/recover", params={"redirect_to": redirect_to}, json={"email": email}
        )

    async def update_password(self, access_token: str, password: str) -> None:
        await self._call("PUT", "/user", access_token=access_token, json={"password": password})

    async def logout_all(self, access_token: str, *, keep_current: bool) -> None:
        """End the user's other sessions (``others``) or every session (``global``)."""
        scope = "others" if keep_current else "global"
        await self._call("POST", "/logout", access_token=access_token, params={"scope": scope})

    async def list_factors(self, access_token: str) -> list[MfaFactor]:
        body = await self._call("GET", "/user", access_token=access_token)
        factors = []
        for raw in body.get("factors") or []:
            try:
                factors.append(
                    MfaFactor(
                        id=uuid.UUID(str(raw["id"])),
                        factor_type=str(raw.get("factor_type", "")),
                        status=str(raw.get("status", "")),
                        friendly_name=raw.get("friendly_name"),
                    )
                )
            except (KeyError, ValueError):
                continue
        return factors

    async def enroll_totp(
        self, access_token: str, friendly_name: str, issuer: str
    ) -> TotpEnrollment:
        body = await self._call(
            "POST",
            "/factors",
            access_token=access_token,
            json={"factor_type": "totp", "friendly_name": friendly_name, "issuer": issuer},
        )
        totp = body.get("totp") or {}
        try:
            return TotpEnrollment(
                factor_id=uuid.UUID(str(body["id"])),
                qr_code_svg=str(totp["qr_code"]),
                secret=str(totp["secret"]),
                uri=str(totp["uri"]),
            )
        except (KeyError, ValueError) as exc:
            raise UpstreamError() from exc

    async def challenge(self, access_token: str, factor_id: uuid.UUID) -> MfaChallenge:
        body = await self._call(
            "POST", f"/factors/{factor_id}/challenge", access_token=access_token
        )
        try:
            return MfaChallenge(id=uuid.UUID(str(body["id"])), expires_at=int(body["expires_at"]))
        except (KeyError, ValueError, TypeError) as exc:
            raise UpstreamError() from exc

    async def verify(
        self, access_token: str, factor_id: uuid.UUID, challenge_id: uuid.UUID, code: str
    ) -> AuthTokens:
        body = await self._call(
            "POST",
            f"/factors/{factor_id}/verify",
            access_token=access_token,
            json={"challenge_id": str(challenge_id), "code": code},
        )
        return _tokens(body)


def _tokens(body: dict[str, Any]) -> AuthTokens:
    try:
        return AuthTokens(
            access_token=str(body["access_token"]),
            refresh_token=str(body["refresh_token"]),
            expires_in=int(body["expires_in"]),
        )
    except (KeyError, ValueError, TypeError) as exc:
        raise UpstreamError() from exc


class _SignUpExists(AppError):
    """Internal marker: the address is already registered (never surfaced)."""


def _map_error(response: httpx.Response) -> AppError:
    try:
        payload = response.json()
    except ValueError:
        payload = {}
    error_code = str(payload.get("error_code") or payload.get("error") or "")
    status = response.status_code
    # Do not forward provider messages: they can leak account existence or internals.
    if status == 429 or error_code.startswith("over_"):
        return RateLimited()
    if error_code in {"user_banned"}:
        return AccountLocked()
    if error_code in {"user_already_exists", "email_exists"}:
        return _SignUpExists()
    if error_code == "weak_password":
        return ValidationFailed(
            "The password is too weak.", details=[{"field": "password", "reason": "WEAK_PASSWORD"}]
        )
    if error_code == "same_password":
        return ValidationFailed(
            "The new password must differ from the current one.",
            details=[{"field": "password", "reason": "SAME_PASSWORD"}],
        )
    if error_code == "reauthentication_needed":
        return Unauthenticated("Sign in again before changing the password.")
    if error_code in {"email_address_invalid", "email_address_not_authorized"}:
        return ValidationFailed(details=[{"field": "email", "reason": "INVALID_VALUE"}])
    if error_code in {"signup_disabled", "email_provider_disabled"}:
        return Forbidden("Registration is currently closed.", code="REGISTRATION_CLOSED")
    if error_code in {"mfa_verification_failed", "mfa_challenge_expired"}:
        return ValidationFailed(
            "The verification code is invalid or expired.",
            details=[{"field": "code", "reason": "INVALID_CODE"}],
        )
    if error_code in {
        "mfa_factor_not_found",
        "mfa_factor_name_conflict",
        "too_many_enrolled_mfa_factors",
    }:
        return ValidationFailed(details=[{"field": "factor_id", "reason": error_code.upper()}])
    if status in {400, 401, 403, 404, 422}:
        # Covers invalid_credentials, email_not_confirmed, invalid refresh token, etc.
        return Unauthenticated("Authentication failed.")
    logger.warning("supabase auth error", extra={"status": status, "error_code": error_code})
    return UpstreamError()
