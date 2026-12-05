"""Session helpers for multi-actor integration scenarios.

The API client keeps one cookie jar, so each helper signs the previous actor
out of the jar before signing the next one in.
"""

from __future__ import annotations

import uuid

import httpx

from tests.integration.conftest import World
from tests.integration.fake_supabase import VALID_TOTP_CODE


def csrf(api: httpx.AsyncClient) -> dict[str, str]:
    return {"x-csrf-token": api.cookies.get("__Host-smsw-csrf") or ""}


def idempotent(api: httpx.AsyncClient) -> dict[str, str]:
    return {**csrf(api), "idempotency-key": uuid.uuid4().hex}


async def sign_in(api: httpx.AsyncClient, email: str, password: str, *, mfa: bool = False) -> None:
    api.cookies.clear()
    response = await api.post(
        "/api/v1/auth/session",
        json={"grant_type": "password", "email": email, "password": password},
    )
    assert response.status_code == 201, response.text
    if not mfa:
        return
    state = await api.get("/api/v1/auth/step-up/challenge")
    verified = [f for f in state.json()["data"]["factors"] if f["status"] == "verified"]
    if verified:
        factor_id = verified[0]["id"]
    else:
        enrolled = await api.post(
            "/api/v1/auth/mfa/factors", json={"friendly_name": "Authenticator"}, headers=csrf(api)
        )
        assert enrolled.status_code == 201, enrolled.text
        factor_id = enrolled.json()["data"]["factor_id"]
    challenge = await api.post(
        "/api/v1/auth/step-up/challenge", json={"factor_id": factor_id}, headers=csrf(api)
    )
    assert challenge.status_code == 201, challenge.text
    verify = await api.post(
        "/api/v1/auth/step-up/verify",
        json={
            "factor_id": factor_id,
            "challenge_id": challenge.json()["data"]["challenge_id"],
            "code": VALID_TOTP_CODE,
        },
        headers=csrf(api),
    )
    assert verify.status_code == 200, verify.text


class Actors:
    """Creates users with platform roles and switches the client between them."""

    def __init__(self, api: httpx.AsyncClient, world: World) -> None:
        self.api = api
        self.world = world
        self._credentials: dict[str, tuple[str, str, uuid.UUID, bool]] = {}

    def add(self, name: str, *roles: str, display_name: str | None = None) -> uuid.UUID:
        email, password, profile_id = self.world.user(display_name=display_name or name.title())
        for role in roles:
            self.world.grant_platform_role(profile_id, role)
        self._credentials[name] = (email, password, profile_id, bool(roles))
        return profile_id

    async def use(self, name: str) -> httpx.AsyncClient:
        email, password, _, privileged = self._credentials[name]
        await sign_in(self.api, email, password, mfa=privileged)
        return self.api
