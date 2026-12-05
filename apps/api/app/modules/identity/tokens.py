"""Verification of Supabase Auth access tokens against the project's JWKS.

Only asymmetric algorithms are accepted; issuer, audience, expiry, not-before
and the presence of ``sub``/``session_id`` are mandatory. Keys are cached and
refreshed when an unknown ``kid`` appears (key rotation), with a floor on
refresh frequency so a flood of forged ``kid`` values cannot hammer Supabase.
"""

from __future__ import annotations

import asyncio
import time
import uuid
from dataclasses import dataclass
from typing import Any

import httpx
import jwt

from app.core.errors import ServiceUnavailable, Unauthenticated

_MIN_REFRESH_INTERVAL_SECONDS = 30.0
_LEEWAY_SECONDS = 30


@dataclass(frozen=True, slots=True)
class AuthMethod:
    method: str
    timestamp: int


@dataclass(frozen=True, slots=True)
class VerifiedToken:
    subject: uuid.UUID
    session_id: uuid.UUID
    aal: str
    amr: tuple[AuthMethod, ...]
    issued_at: int
    expires_at: int
    claims: dict[str, Any]

    @property
    def mfa_verified(self) -> bool:
        return self.aal == "aal2"

    def last_mfa_at(self) -> int | None:
        """Unix time of the most recent second-factor verification in this session."""
        times = [m.timestamp for m in self.amr if m.method in {"totp", "phone", "webauthn"}]
        return max(times) if times else None


class JwksCache:
    def __init__(
        self,
        jwks_url: str,
        http: httpx.AsyncClient,
        *,
        cache_seconds: int,
        algorithms: tuple[str, ...],
    ) -> None:
        self._url = jwks_url
        self._http = http
        self._cache_seconds = cache_seconds
        self._algorithms = algorithms
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched_at = 0.0
        self._lock = asyncio.Lock()

    @property
    def algorithms(self) -> tuple[str, ...]:
        return self._algorithms

    async def _refresh(self) -> None:
        try:
            response = await self._http.get(self._url, timeout=5.0)
            response.raise_for_status()
            payload = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise ServiceUnavailable("Identity provider keys are unavailable.") from exc
        keys: dict[str, jwt.PyJWK] = {}
        for raw in payload.get("keys", []):
            kid = raw.get("kid")
            alg = raw.get("alg")
            if not kid or alg not in self._algorithms:
                continue
            keys[kid] = jwt.PyJWK(raw, algorithm=alg)
        self._keys = keys
        self._fetched_at = time.monotonic()

    async def get(self, kid: str) -> jwt.PyJWK:
        now = time.monotonic()
        expired = now - self._fetched_at > self._cache_seconds
        if kid not in self._keys or expired:
            async with self._lock:
                now = time.monotonic()
                stale = now - self._fetched_at > self._cache_seconds
                may_refresh = now - self._fetched_at > _MIN_REFRESH_INTERVAL_SECONDS
                if (kid not in self._keys and may_refresh) or stale:
                    await self._refresh()
        key = self._keys.get(kid)
        if key is None:
            raise Unauthenticated()
        return key

    async def ready(self) -> bool:
        try:
            async with self._lock:
                await self._refresh()
        except ServiceUnavailable:
            return False
        return bool(self._keys)


class TokenVerifier:
    def __init__(self, jwks: JwksCache, *, issuer: str, audience: str) -> None:
        self._jwks = jwks
        self._issuer = issuer
        self._audience = audience

    async def verify(self, token: str) -> VerifiedToken:
        if not token or len(token) > 8_192:
            raise Unauthenticated()
        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise Unauthenticated() from exc
        kid = header.get("kid")
        if not isinstance(kid, str) or header.get("alg") not in self._jwks.algorithms:
            raise Unauthenticated()
        key = await self._jwks.get(kid)
        try:
            claims: dict[str, Any] = jwt.decode(
                token,
                key=key,
                algorithms=[key.algorithm_name],
                audience=self._audience,
                issuer=self._issuer,
                leeway=_LEEWAY_SECONDS,
                options={"require": ["exp", "iat", "iss", "aud", "sub", "session_id"]},
            )
        except jwt.PyJWTError as exc:
            raise Unauthenticated() from exc

        if claims.get("role") != "authenticated":
            raise Unauthenticated()
        try:
            subject = uuid.UUID(str(claims["sub"]))
            session_id = uuid.UUID(str(claims["session_id"]))
        except ValueError as exc:
            raise Unauthenticated() from exc

        amr: list[AuthMethod] = []
        for entry in claims.get("amr") or []:
            if isinstance(entry, dict) and isinstance(entry.get("method"), str):
                stamp = entry.get("timestamp")
                if isinstance(stamp, int):
                    amr.append(AuthMethod(entry["method"], stamp))
        aal = claims.get("aal")
        return VerifiedToken(
            subject=subject,
            session_id=session_id,
            aal=aal if aal in {"aal1", "aal2"} else "aal1",
            amr=tuple(amr),
            issued_at=int(claims["iat"]),
            expires_at=int(claims["exp"]),
            claims=claims,
        )
