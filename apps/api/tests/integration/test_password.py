"""Password recovery and change against the real schema, RLS and audit trail."""

from __future__ import annotations

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.fake_supabase import FakeSupabaseAuth

NEW_PASSWORD = "kata-sandi-baru-2026"


async def _login(api: httpx.AsyncClient, email: str, password: str) -> httpx.Response:
    return await api.post(
        "/api/v1/auth/session",
        json={"grant_type": "password", "email": email, "password": password},
    )


def _csrf(api: httpx.AsyncClient) -> dict[str, str]:
    return {"x-csrf-token": api.cookies.get("__Host-smsw-csrf") or ""}


async def test_recovery_request_is_uniform_and_points_to_web_origin(
    api: httpx.AsyncClient, world: World, idp: FakeSupabaseAuth
) -> None:
    email, _, _ = world.user()
    known = await api.post(
        "/api/v1/auth/password/recovery",
        json={"email": email},
        headers={"origin": "http://localhost:3000"},
    )
    unknown = await api.post(
        "/api/v1/auth/password/recovery", json={"email": "tidak-ada@example.org"}
    )
    assert known.status_code == unknown.status_code == 202
    assert known.json()["data"] == unknown.json()["data"]
    assert idp.recoveries[0] == (email.lower(), "http://localhost:3000/atur-ulang-sandi")
    assert idp.recoveries[1][1].endswith("/atur-ulang-sandi")

    foreign = await api.post(
        "/api/v1/auth/password/recovery",
        json={"email": email},
        headers={"origin": "https://evil.example"},
    )
    assert foreign.status_code == 403


async def test_recovery_rate_limit_per_account(api: httpx.AsyncClient, world: World) -> None:
    email, _, _ = world.user()
    statuses = [
        (await api.post("/api/v1/auth/password/recovery", json={"email": email})).status_code
        for _ in range(4)
    ]
    assert statuses == [202, 202, 202, 429]


async def test_reset_with_recovery_token_ends_all_sessions(
    api: httpx.AsyncClient, world: World, idp: FakeSupabaseAuth
) -> None:
    email, password, user_id = world.user()
    assert (await _login(api, email, password)).status_code == 201
    old_access = api.cookies.get("__Secure-smsw-at")
    api.cookies.clear()

    mismatch = await api.post(
        "/api/v1/auth/password/reset",
        json={
            "recovery_token": idp.recovery_token(email),
            "password": NEW_PASSWORD,
            "password_confirmation": NEW_PASSWORD + "x",
        },
    )
    assert mismatch.status_code == 422

    reset = await api.post(
        "/api/v1/auth/password/reset",
        json={
            "recovery_token": idp.recovery_token(email),
            "password": NEW_PASSWORD,
            "password_confirmation": NEW_PASSWORD,
        },
    )
    assert reset.status_code == 200, reset.text
    assert reset.json()["data"]["status"] == "password_updated"
    assert "global" in idp.logout_scopes

    replay = await api.get("/api/v1/auth/me", headers={"authorization": f"Bearer {old_access}"})
    assert replay.status_code == 401
    assert (await _login(api, email, password)).status_code == 401
    assert (await _login(api, email, NEW_PASSWORD)).status_code == 201
    assert world.fetch(
        "select outcome from audit.audit_events where action = 'identity.password.reset'"
        " and actor_profile_id = %s",
        (user_id,),
    ) == [("success",)]


async def test_reset_refuses_an_ordinary_session_token(
    api: httpx.AsyncClient, world: World
) -> None:
    email, password, _ = world.user()
    assert (await _login(api, email, password)).status_code == 201
    session_token = api.cookies.get("__Secure-smsw-at") or ""
    api.cookies.clear()
    response = await api.post(
        "/api/v1/auth/password/reset",
        json={
            "recovery_token": session_token,
            "password": NEW_PASSWORD,
            "password_confirmation": NEW_PASSWORD,
        },
    )
    assert response.status_code == 401
    garbage = await api.post(
        "/api/v1/auth/password/reset",
        json={
            "recovery_token": "x" * 40,
            "password": NEW_PASSWORD,
            "password_confirmation": NEW_PASSWORD,
        },
    )
    assert garbage.status_code == 401


async def test_change_password_needs_current_password_and_keeps_this_session(
    api: httpx.AsyncClient, world: World, idp: FakeSupabaseAuth
) -> None:
    email, password, user_id = world.user()
    assert (await _login(api, email, password)).status_code == 201
    other_access = api.cookies.get("__Secure-smsw-at")
    api.cookies.clear()
    assert (await _login(api, email, password)).status_code == 201

    body = {
        "current_password": password,
        "password": NEW_PASSWORD,
        "password_confirmation": NEW_PASSWORD,
    }
    no_csrf = await api.put("/api/v1/auth/me/password", json=body)
    assert no_csrf.status_code == 403

    wrong = await api.put(
        "/api/v1/auth/me/password",
        json={**body, "current_password": "salah-sekali-123"},
        headers=_csrf(api),
    )
    assert wrong.status_code == 422
    assert wrong.json()["error"]["details"][0]["field"] == "current_password"

    changed = await api.put("/api/v1/auth/me/password", json=body, headers=_csrf(api))
    assert changed.status_code == 200, changed.text
    assert "others" in idp.logout_scopes

    assert (await api.get("/api/v1/auth/me")).status_code == 200
    replay = await api.get("/api/v1/auth/me", headers={"authorization": f"Bearer {other_access}"})
    assert replay.status_code == 401
    assert world.fetch(
        "select outcome, reason_code from audit.audit_events"
        " where action = 'identity.password.change' and actor_profile_id = %s"
        " order by occurred_at",
        (user_id,),
    ) == [("failure", "INVALID_CURRENT_PASSWORD"), ("success", None)]
