"""Support tickets and help articles against the real schema (API_CONTRACTS §11):
requester-only visibility, internal notes, assignment, resolution, rating."""

from __future__ import annotations

import httpx

from tests.integration.conftest import World, pytestmark  # noqa: F401
from tests.integration.helpers import Actors, csrf


async def test_ticket_lifecycle_and_visibility(api: httpx.AsyncClient, world: World) -> None:
    actors = Actors(api, world)
    actors.add("warga", display_name="Warga Uji")
    actors.add("other", display_name="Warga Lain")
    actors.add("agent", "support_operator", display_name="Agen Uji")

    await actors.use("warga")
    created = await api.post(
        "/api/v1/support/tickets",
        json={
            "subject": "Tidak bisa masuk akun",
            "category": "account",
            "message": "Saya lupa kata sandi dan email pemulihan tidak masuk.",
        },
        headers=csrf(api),
    )
    assert created.status_code == 201, created.text
    ticket = created.json()["data"]["ticket"]
    ticket_id = ticket["id"]
    assert ticket["ticket_number"].startswith("TKT-")
    assert ticket["is_mine"] is True
    # Requesters cannot add internal notes or act as operators.
    note = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/messages",
        json={"body": "catatan", "internal": True},
        headers=csrf(api),
    )
    assert note.status_code == 403
    assert (
        await api.post(f"/api/v1/support/tickets/{ticket_id}/assign", headers=csrf(api))
    ).status_code == 403
    assert (await api.get("/api/v1/admin/support/tickets")).status_code == 403

    await actors.use("other")
    assert (await api.get(f"/api/v1/support/tickets/{ticket_id}")).status_code == 404
    assert (await api.get("/api/v1/support/tickets")).json()["data"] == []

    await actors.use("agent")
    queue = await api.get("/api/v1/admin/support/tickets", params={"assignment": "unassigned"})
    [queued] = [t for t in queue.json()["data"] if t["id"] == ticket_id]
    assert queued["requester_name"] == "Warga Uji"
    assigned = await api.post(f"/api/v1/support/tickets/{ticket_id}/assign", headers=csrf(api))
    assert assigned.json()["data"]["ticket"]["assigned_to_name"] == "Agen Uji"
    await api.post(
        f"/api/v1/support/tickets/{ticket_id}/messages",
        json={"body": "Akun terkunci karena salah sandi 5 kali.", "internal": True},
        headers=csrf(api),
    )
    reply = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/messages",
        json={"body": "Mohon konfirmasi nomor telepon terdaftar."},
        headers=csrf(api),
    )
    assert reply.json()["data"]["ticket"]["first_response_at"] is not None
    waiting = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/status",
        json={"status": "waiting_requester"},
        headers=csrf(api),
    )
    assert waiting.json()["data"]["ticket"]["status"] == "waiting_requester"

    await actors.use("warga")
    detail = (await api.get(f"/api/v1/support/tickets/{ticket_id}")).json()["data"]
    assert all(e["visibility"] == "public" for e in detail["events"])
    assert {e["author_role"] for e in detail["events"]} == {"requester", "support"}
    answered = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/messages",
        json={"body": "Nomor saya 081234567890."},
        headers=csrf(api),
    )
    assert answered.json()["data"]["ticket"]["status"] == "open"
    early_rating = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/rating", json={"rating": 5}, headers=csrf(api)
    )
    assert early_rating.status_code in {403, 422}

    await actors.use("agent")
    resolved = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/resolve",
        json={"resolution_summary": "Akun dibuka kembali dan sandi direset."},
        headers=csrf(api),
    )
    assert resolved.json()["data"]["ticket"]["status"] == "resolved"
    summary = (await api.get("/api/v1/admin/support/summary")).json()["data"]
    assert summary["median_first_response_minutes"] is not None

    await actors.use("warga")
    rated = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/rating", json={"rating": 5}, headers=csrf(api)
    )
    assert rated.json()["data"]["ticket"]["satisfaction_rating"] == 5
    closed = await api.post(f"/api/v1/support/tickets/{ticket_id}/close", headers=csrf(api))
    assert closed.json()["data"]["ticket"]["status"] == "closed"
    late = await api.post(
        f"/api/v1/support/tickets/{ticket_id}/messages",
        json={"body": "Terima kasih"},
        headers=csrf(api),
    )
    assert late.status_code == 409


async def test_help_articles_are_public_only_when_published(
    api: httpx.AsyncClient, world: World
) -> None:
    actors = Actors(api, world)
    actors.add("editor", "support_operator")
    await actors.use("editor")
    article = {
        "kind": "faq",
        "slug": "cara-daftar-minat",
        "title": "Bagaimana cara mendaftar minat?",
        "summary": "Langkah singkat mendaftar minat internet rumah.",
        "body": "Buka halaman kampanye masjid, isi formulir, lalu tandai lokasi rumah di peta.",
        "topic": "household",
    }
    created = await api.post("/api/v1/admin/support/articles", json=article, headers=csrf(api))
    assert created.status_code == 201, created.text
    article_id = created.json()["data"]["id"]

    api.cookies.clear()
    assert (await api.get("/api/v1/public/help/articles/cara-daftar-minat")).status_code == 404

    await actors.use("editor")
    published = await api.post(
        f"/api/v1/admin/support/articles/{article_id}/publish", headers=csrf(api)
    )
    assert published.status_code == 200, published.text
    assert published.json()["data"]["status"] == "published"

    api.cookies.clear()
    listed = await api.get("/api/v1/public/help/articles", params={"kind": "faq", "q": "minat"})
    assert [a["slug"] for a in listed.json()["data"]] == ["cara-daftar-minat"]
    assert "id" not in listed.json()["data"][0]
    bad = await api.get("/api/v1/public/help/articles/Bad%20Slug")
    assert bad.status_code == 422
