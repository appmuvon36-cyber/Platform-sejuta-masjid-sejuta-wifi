"""Admin operations against the real schema (API_CONTRACTS §10, RBAC §7):
permission-filtered queues, user search, and role grants (request, approve,
finalize; one administrator may do all three, ADR 0010)."""

from __future__ import annotations

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, csrf


async def test_role_grant_needs_request_approval_and_finalize(
    api: httpx.AsyncClient, world: World
) -> None:
    actors = Actors(api, world)
    target = actors.add("calon", display_name="Calon Operator")
    actors.add("identity", "identity_admin", display_name="Admin Identitas")
    actors.add("security", "security_admin", display_name="Admin Keamanan")

    await actors.use("identity")
    found = await api.get("/api/v1/admin/users", params={"q": "Calon Oper"})
    assert [u["id"] for u in found.json()["data"]] == [str(target)]
    wildcard = await api.get("/api/v1/admin/users", params={"q": "%%"})
    assert wildcard.json()["data"] == []

    not_platform = await api.post(
        "/api/v1/admin/role-requests",
        json={"profile_id": str(target), "role_key": "mosque_admin", "reason": "Uji coba peran"},
        headers=csrf(api),
    )
    assert not_platform.status_code == 422
    created = await api.post(
        "/api/v1/admin/role-requests",
        json={
            "profile_id": str(target),
            "role_key": "support_operator",
            "reason": "Bergabung dengan tim bantuan",
            "valid_days": 90,
        },
        headers=csrf(api),
    )
    assert created.status_code == 201, created.text
    request_id = created.json()["data"]["id"]
    assert created.json()["data"]["role_key"] == "support_operator"
    # Granting before approval is refused; approving needs identity.role.approve.
    early = await api.post(
        "/api/v1/admin/role-assignments",
        json={"approval_request_id": request_id},
        headers=csrf(api),
    )
    assert early.status_code == 409
    assert (
        await api.post(
            f"/api/v1/admin/role-requests/{request_id}/approve", json={}, headers=csrf(api)
        )
    ).status_code == 403

    await actors.use("security")
    queues = (await api.get("/api/v1/admin/operations/queues")).json()["data"]
    assert {"key": "role_requests", "count": 1}.items() <= next(
        q for q in queues if q["key"] == "role_requests"
    ).items()
    approved = await api.post(
        f"/api/v1/admin/role-requests/{request_id}/approve",
        json={"reason": "Disetujui kepala tim"},
        headers=csrf(api),
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["data"]["decided_by_name"] == "Admin Keamanan"
    # The approver cannot finalize someone else's request.
    assert (
        await api.post(
            "/api/v1/admin/role-assignments",
            json={"approval_request_id": request_id},
            headers=csrf(api),
        )
    ).status_code == 403

    await actors.use("identity")
    granted = await api.post(
        "/api/v1/admin/role-assignments",
        json={"approval_request_id": request_id},
        headers=csrf(api),
    )
    assert granted.status_code == 201, granted.text
    detail = granted.json()["data"]
    assert detail["user"]["active_roles"] == ["support_operator"]
    [assignment] = detail["role_assignments"]
    assert assignment["approved_by_name"] == "Admin Keamanan"
    assert assignment["expires_at"] is not None
    reused = await api.post(
        "/api/v1/admin/role-assignments",
        json={"approval_request_id": request_id},
        headers=csrf(api),
    )
    assert reused.status_code == 409

    revoked = await api.request(
        "DELETE",
        f"/api/v1/admin/role-assignments/{assignment['id']}",
        json={"reason": "Pindah tugas"},
        headers=csrf(api),
    )
    assert revoked.status_code == 200, revoked.text
    assert revoked.json()["data"]["user"]["active_roles"] == []

    suspended = await api.patch(
        f"/api/v1/admin/users/{target}/status",
        json={"status": "suspended", "reason": "Pelanggaran ketentuan"},
        headers=csrf(api),
    )
    assert suspended.json()["data"]["user"]["status"] == "suspended"

    # Accounts without any operational permission see no queues at all.
    actors.add("biasa")
    await actors.use("biasa")
    assert (await api.get("/api/v1/admin/operations/queues")).status_code == 403


async def test_one_administrator_may_request_approve_and_grant_own_role(
    api: httpx.AsyncClient, world: World
) -> None:
    actors = Actors(api, world)
    owner = actors.add(
        "pemilik", "identity_admin", "security_admin", display_name="Pemilik Platform"
    )
    await actors.use("pemilik")
    created = await api.post(
        "/api/v1/admin/role-requests",
        json={
            "profile_id": str(owner),
            "role_key": "auditor",
            "reason": "Pemilik memegang semua peran",
        },
        headers=csrf(api),
    )
    assert created.status_code == 201, created.text
    request_id = created.json()["data"]["id"]
    approved = await api.post(
        f"/api/v1/admin/role-requests/{request_id}/approve",
        json={"reason": "Disetujui pemilik"},
        headers=csrf(api),
    )
    assert approved.status_code == 200, approved.text
    granted = await api.post(
        "/api/v1/admin/role-assignments",
        json={"approval_request_id": request_id},
        headers=csrf(api),
    )
    assert granted.status_code == 201, granted.text
    detail = granted.json()["data"]
    assert "auditor" in detail["user"]["active_roles"]
    [assignment] = [a for a in detail["role_assignments"] if a["role_key"] == "auditor"]
    assert assignment["approved_by_name"] == "Pemilik Platform"
