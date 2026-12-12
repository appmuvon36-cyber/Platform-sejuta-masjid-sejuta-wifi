"""End-to-end security behaviour against the real schema and RLS policies."""

from __future__ import annotations

import uuid

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.fake_supabase import VALID_TOTP_CODE, FakeSupabaseAuth


async def _login(api: httpx.AsyncClient, email: str, password: str) -> httpx.Response:
    return await api.post(
        "/api/v1/auth/session",
        json={
            "grant_type": "password",
            "email": email,
            "password": password,
            "redirect_to": "/mosque/dashboard",
        },
    )


def _csrf(api: httpx.AsyncClient) -> dict[str, str]:
    return {"x-csrf-token": api.cookies.get("__Host-smsw-csrf") or ""}


async def test_login_sets_hardened_cookies_and_audits(api: httpx.AsyncClient, world: World) -> None:
    email, password, user_id = world.user(display_name="Ahmad")
    response = await _login(api, email, password)
    assert response.status_code == 201, response.text
    data = response.json()["data"]
    assert data["me"]["actor"] == {
        "id": str(user_id),
        "email": email,
        "display_name": "Ahmad",
        "phone_number": None,
        "status": "active",
        "active_organization_id": None,
    }
    assert data["me"]["capabilities"] == []
    assert data["redirect_to"] == "/mosque/dashboard"
    cookies = response.headers.get_list("set-cookie")
    access = next(c for c in cookies if c.startswith("__Secure-smsw-at="))
    assert "HttpOnly" in access
    assert "Secure" in access
    assert "Path=/api/v1" in access
    refresh = next(c for c in cookies if c.startswith("__Secure-smsw-rt="))
    assert "SameSite=strict" in refresh
    assert "Path=/api/v1/auth/session" in refresh
    assert any(c.startswith("__Host-smsw-csrf=") for c in cookies)
    assert world.fetch(
        "select count(*) from app.user_sessions where profile_id = %s", (user_id,)
    ) == [(1,)]
    assert world.fetch(
        "select outcome from audit.audit_events where action = 'auth.session.create'"
        " and actor_profile_id = %s",
        (user_id,),
    ) == [("success",)]


async def test_wrong_password_is_generic_and_audited(api: httpx.AsyncClient, world: World) -> None:
    email, _, _ = world.user()
    response = await _login(api, email, "wrong-password-123")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "UNAUTHENTICATED"
    assert (
        world.fetch(
            "select count(*) from audit.audit_events where action = 'auth.session.create'"
            " and outcome = 'failure' and actor_profile_id is null"
        )[0][0]
        >= 1
    )


async def test_login_from_foreign_origin_rejected(api: httpx.AsyncClient, world: World) -> None:
    email, password, _ = world.user()
    response = await api.post(
        "/api/v1/auth/session",
        json={"grant_type": "password", "email": email, "password": password},
        headers={"origin": "https://evil.example"},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ORIGIN_NOT_ALLOWED"


async def test_cookie_mutation_requires_csrf_then_logout_revokes(
    api: httpx.AsyncClient, world: World, idp: FakeSupabaseAuth
) -> None:
    email, password, user_id = world.user()
    assert (await _login(api, email, password)).status_code == 201
    assert (await api.get("/api/v1/auth/me")).status_code == 200

    denied = await api.delete("/api/v1/auth/session")
    assert denied.status_code == 403
    assert denied.json()["error"]["code"] == "CSRF_FAILED"

    forged = await api.delete("/api/v1/auth/session", headers={"x-csrf-token": "a.b"})
    assert forged.status_code == 403

    access = api.cookies.get("__Secure-smsw-at")
    ok = await api.delete("/api/v1/auth/session", headers=_csrf(api))
    assert ok.status_code == 204
    assert idp.logouts

    # The same access token is refused immediately after logout.
    replay = await api.get("/api/v1/auth/me", headers={"authorization": f"Bearer {access}"})
    assert replay.status_code == 401
    assert world.fetch(
        "select revoked_reason from app.user_sessions where profile_id = %s", (user_id,)
    ) == [("logout",)]


async def test_refresh_rotates_session(api: httpx.AsyncClient, world: World) -> None:
    email, password, _ = world.user()
    assert (await _login(api, email, password)).status_code == 201
    response = await api.post("/api/v1/auth/session/refresh")
    assert response.status_code == 200, response.text
    assert response.json()["data"]["me"]["actor"]["email"] == email


async def test_suspended_and_unprovisioned_accounts(
    api: httpx.AsyncClient, world: World, idp: FakeSupabaseAuth
) -> None:
    email, password, _ = world.user(status="suspended")
    locked = await _login(api, email, password)
    assert locked.status_code == 423
    assert locked.json()["error"]["code"] == "ACCOUNT_LOCKED"

    email2, password2, _ = world.user(provisioned=False)
    missing = await _login(api, email2, password2)
    assert missing.status_code == 403
    assert missing.json()["error"]["code"] == "ACCOUNT_NOT_PROVISIONED"
    assert len(idp.logouts) == 2  # identity-provider sessions were ended


async def test_permission_denied_without_grant(api: httpx.AsyncClient, world: World) -> None:
    email, password, user_id = world.user()
    assert (await _login(api, email, password)).status_code == 201
    response = await api.get("/api/v1/admin/roles")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert world.fetch(
        "select reason_code, metadata_redacted->>'permission' from audit.audit_events"
        " where action = 'authorization.denied' and actor_profile_id = %s",
        (user_id,),
    ) == [("PERMISSION_MISSING", "role.catalogue.read")]


async def test_privileged_role_requires_totp_before_access(
    api: httpx.AsyncClient, world: World
) -> None:
    email, password, user_id = world.user(display_name="Auditor Uji")
    world.grant_platform_role(user_id, "auditor")
    login = await _login(api, email, password)
    me = login.json()["data"]["me"]
    assert me["mfa"] == {"required": True, "satisfied": False, "verified_factor_count": 0}
    assert "audit_event.read" not in me["capabilities"]

    blocked = await api.get("/api/v1/admin/audit-events")
    assert blocked.status_code == 428
    assert blocked.json()["error"]["code"] == "MFA_REQUIRED"

    enrolled = await api.post(
        "/api/v1/auth/mfa/factors", json={"friendly_name": "Authenticator"}, headers=_csrf(api)
    )
    assert enrolled.status_code == 201, enrolled.text
    factor_id = enrolled.json()["data"]["factor_id"]
    challenge = await api.post(
        "/api/v1/auth/step-up/challenge", json={"factor_id": factor_id}, headers=_csrf(api)
    )
    assert challenge.status_code == 201
    challenge_id = challenge.json()["data"]["challenge_id"]

    wrong = await api.post(
        "/api/v1/auth/step-up/verify",
        json={"factor_id": factor_id, "challenge_id": challenge_id, "code": "000000"},
        headers=_csrf(api),
    )
    assert wrong.status_code == 422

    verified = await api.post(
        "/api/v1/auth/step-up/verify",
        json={"factor_id": factor_id, "challenge_id": challenge_id, "code": VALID_TOTP_CODE},
        headers=_csrf(api),
    )
    assert verified.status_code == 200, verified.text
    assert verified.json()["data"]["me"]["mfa"]["satisfied"] is True
    assert "audit_event.read" in verified.json()["data"]["me"]["capabilities"]

    events = await api.get("/api/v1/admin/audit-events", params={"limit": 5})
    assert events.status_code == 200, events.text
    body = events.json()
    assert body["meta"]["pagination"]["limit"] == 5
    actions = {e["action"] for e in body["data"]}
    assert actions & {"auth.mfa.verify", "authorization.denied", "auth.session.create"}

    state = await api.get("/api/v1/auth/step-up/challenge")
    assert state.json()["data"]["aal"] == "aal2"
    assert state.json()["data"]["fresh_until"] is not None


async def test_sessions_list_and_revoke_other(
    api: httpx.AsyncClient, world: World, idp: FakeSupabaseAuth
) -> None:
    email, password, _ = world.user()
    first = await _login(api, email, password)
    first_access = api.cookies.get("__Secure-smsw-at")
    assert first.status_code == 201
    api.cookies.clear()
    assert (await _login(api, email, password)).status_code == 201

    sessions = (await api.get("/api/v1/auth/sessions")).json()["data"]
    assert len(sessions) == 2
    other = next(s for s in sessions if not s["current"])
    revoked = await api.delete(f"/api/v1/auth/sessions/{other['session_id']}", headers=_csrf(api))
    assert revoked.status_code == 204
    replay = await api.get("/api/v1/auth/me", headers={"authorization": f"Bearer {first_access}"})
    assert replay.status_code == 401
    unknown = await api.delete(
        "/api/v1/auth/sessions/00000000-0000-4000-8000-000000000000", headers=_csrf(api)
    )
    assert unknown.status_code == 404


async def test_account_rate_limit(api: httpx.AsyncClient, world: World) -> None:
    email, _, _ = world.user()
    statuses = [(await _login(api, email, "wrong-password-123")).status_code for _ in range(6)]
    assert statuses[:5] == [401] * 5
    assert statuses[5] == 429
    limited = await _login(api, email, "wrong-password-123")
    assert int(limited.headers["retry-after"]) > 0


async def test_isp_session_organization_context_is_session_bound_and_audited(
    api: httpx.AsyncClient, world: World
) -> None:
    email, password, user_id = world.user(display_name="Operator ISP Multi")
    org_a = uuid.UUID("10000000-0000-4000-8000-000000000001")
    org_b = uuid.UUID("10000000-0000-4000-8000-000000000002")
    org_not_member = uuid.UUID("10000000-0000-4000-8000-000000000003")
    world.execute(
        "insert into app.organizations (id, organization_type, legal_name, display_name, status)"
        " values (%s, 'isp', 'ISP A PT', 'ISP A', 'pending'),"
        "        (%s, 'isp', 'ISP B PT', 'ISP B', 'pending'),"
        "        (%s, 'isp', 'ISP C PT', 'ISP C', 'pending')",
        (org_a, org_b, org_not_member),
    )
    world.execute(
        "insert into app.organization_members"
        " (organization_id, profile_id, role_id, status, activated_at)"
        " select x.organization_id, x.profile_id, r.id, 'active', now()"
        " from (values (%s::uuid, %s::uuid), (%s::uuid, %s::uuid))"
        " as x(organization_id, profile_id)"
        " cross join app.roles r where r.key = 'isp_admin'",
        (org_a, user_id, org_b, user_id),
    )

    login = await _login(api, email, password)
    assert login.status_code == 201, login.text
    initial = login.json()["data"]["me"]
    assert initial["actor"]["active_organization_id"] is None
    assert initial["capabilities"] == []

    selected = await api.put(f"/api/v1/auth/session/organization/{org_a}", headers=_csrf(api))
    assert selected.status_code == 200, selected.text
    selected_me = selected.json()["data"]
    assert selected_me["actor"]["active_organization_id"] == str(org_a)

    denied = await api.put(
        f"/api/v1/auth/session/organization/{org_not_member}", headers=_csrf(api)
    )
    assert denied.status_code == 403
    assert denied.json()["error"]["code"] == "ORGANIZATION_CONTEXT_INVALID"

    assert world.fetch(
        "select outcome, actor_organization_id from audit.audit_events"
        " where action = 'auth.organization_context.select' and outcome = 'success'"
        " order by occurred_at desc limit 1"
    ) == [("success", org_a)]
    assert world.fetch(
        "select outcome from audit.audit_events"
        " where action = 'auth.organization_context.select' and outcome = 'denied'"
        " and actor_profile_id = %s",
        (user_id,),
    ) == [("denied",)]

    world.execute(
        "update app.organization_members set status = 'removed', removed_at = now()"
        " where profile_id = %s and organization_id = %s",
        (user_id, org_a),
    )
    refreshed = await api.get("/api/v1/auth/me")
    assert refreshed.status_code == 200, refreshed.text
    assert refreshed.json()["data"]["actor"]["active_organization_id"] == str(org_b)
