"""Posts, galleries and mosque documents against the real schema, with an
in-memory stand-in for the Supabase Storage REST API."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass, field

import httpx
import pytest_asyncio

from app.main import build_services, create_app
from tests.conftest import make_settings
from tests.integration.conftest import World, _url_for_login_role, pytestmark  # noqa: F401
from tests.integration.fake_supabase import FakeSupabaseAuth
from tests.integration.helpers import Actors, csrf

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
PDF = b"%PDF-1.7\n" + b"0" * 64


@dataclass
class FakeStorage:
    objects: dict[str, bytes] = field(default_factory=dict)

    def handler(self, request: httpx.Request) -> httpx.Response:
        assert request.headers["apikey"] == "sb_secret_test"
        path = request.url.path.removeprefix("/storage/v1")
        if request.method == "POST" and path.startswith("/object/sign/"):
            key = path.removeprefix("/object/sign/")
            if key not in self.objects:
                return httpx.Response(404, json={"error": "not_found"})
            return httpx.Response(200, json={"signedURL": f"/object/sign/{key}?token=t0k3n"})
        if request.method == "POST" and path.startswith("/object/"):
            self.objects[path.removeprefix("/object/")] = request.content
            return httpx.Response(200, json={"Key": path})
        if request.method == "DELETE" and path.startswith("/object/"):
            self.objects.pop(path.removeprefix("/object/"), None)
            return httpx.Response(200, json={})
        return httpx.Response(400)


@pytest_asyncio.fixture
async def storage() -> FakeStorage:
    return FakeStorage()


@pytest_asyncio.fixture
async def media_api(
    database: str, idp: FakeSupabaseAuth, storage: FakeStorage
) -> AsyncIterator[httpx.AsyncClient]:
    settings = make_settings(
        database_url=_url_for_login_role(),
        allowed_hosts="api.example.org",
        supabase_secret_key="sb_secret_test",
    )

    def route(request: httpx.Request) -> httpx.Response:
        if request.url.path.startswith("/storage/v1/"):
            return storage.handler(request)
        return idp.handler(request)

    upstream = httpx.AsyncClient(transport=httpx.MockTransport(route))
    services = build_services(settings, upstream)
    await services.db.open()
    app = create_app(settings, services=services)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="https://api.example.org",
        headers={"origin": "https://app.example.org", "user-agent": "integration-test"},
    ) as client:
        yield client
    await services.db.close()
    await upstream.aclose()


def _member(world: World, organization_id: object, profile_id: uuid.UUID) -> None:
    world.execute(
        "insert into app.organization_members (organization_id, profile_id, role_id, status,"
        " activated_at) select %s, %s, id, 'active', now()"
        " from app.roles where key = 'mosque_admin'",
        (organization_id, profile_id),
    )


async def test_posts_publish_flow_and_public_reads(
    media_api: httpx.AsyncClient, world: World, storage: FakeStorage
) -> None:
    api = media_api
    actors = Actors(api, world)
    actors.add("editor", "support_operator")
    actors.add("warga")

    await actors.use("warga")
    assert (await api.get("/api/v1/admin/content/posts")).status_code == 403

    await actors.use("editor")
    cover = await api.post(
        "/api/v1/admin/content/media",
        content=PNG,
        headers={**csrf(api), "content-type": "image/png"},
    )
    assert cover.status_code == 201, cover.text
    assert len(storage.objects) == 1
    fake = await api.post(
        "/api/v1/admin/content/media",
        content=b"<html>not an image</html>",
        headers={**csrf(api), "content-type": "image/png"},
    )
    assert fake.status_code == 415
    slug = f"wifi-masjid-{uuid.uuid4().hex[:6]}"
    created = await api.post(
        "/api/v1/admin/content/posts",
        json={
            "kind": "news",
            "slug": slug,
            "title": "WiFi Masjid Hadir di Sarijadi",
            "excerpt": "Warga Sarijadi kini menikmati WiFi masjid.",
            "body": "Isi berita yang cukup panjang untuk lolos validasi panjang minimum. " * 3,
            "category": "program",
            "author_name": "Tim Redaksi",
            "cover_media_id": cover.json()["data"]["id"],
        },
        headers=csrf(api),
    )
    assert created.status_code == 201, created.text
    post = created.json()["data"]
    assert post["status"] == "draft"
    assert (await api.get(f"/api/v1/public/posts/{slug}")).status_code == 404

    published = await api.post(
        f"/api/v1/admin/content/posts/{post['id']}/publish", headers=csrf(api)
    )
    assert published.json()["data"]["status"] == "published"

    api.cookies.clear()
    listing = await api.get("/api/v1/public/posts", params={"kind": "news"})
    assert any(p["slug"] == slug for p in listing.json()["data"])
    detail = (await api.get(f"/api/v1/public/posts/{slug}")).json()["data"]
    assert detail["cover_url"].startswith(
        "https://project-ref.supabase.co/storage/v1/object/public/"
    )
    assert detail["reading_minutes"] >= 1


async def test_mosque_gallery_moderation_and_documents(
    media_api: httpx.AsyncClient, world: World, storage: FakeStorage
) -> None:
    api = media_api
    world.geography()
    actors = Actors(api, world)
    owner = actors.add("pengurus")
    verifier = actors.add("verifier", "campaign_operator")
    actors.add("moderator", "support_operator")
    actors.add("lain")
    fixture = world.public_campaign(owner=owner, verifier=verifier)
    _member(world, fixture["organization_id"], owner)
    mosque_id = fixture["mosque_id"]

    await actors.use("lain")
    denied = await api.post(
        f"/api/v1/mosques/{mosque_id}/gallery",
        params={"title": "Foto Lain"},
        content=PNG,
        headers={**csrf(api), "content-type": "image/png"},
    )
    assert denied.status_code in (403, 404)

    await actors.use("pengurus")
    photo = await api.post(
        f"/api/v1/mosques/{mosque_id}/gallery",
        params={"title": "Kajian Subuh", "caption": "Jamaah kajian"},
        content=PNG,
        headers={**csrf(api), "content-type": "image/png"},
    )
    assert photo.status_code == 201, photo.text
    item = photo.json()["data"]
    assert item["status"] == "published"

    api.cookies.clear()
    public = await api.get("/api/v1/public/gallery", params={"mosque_id": str(mosque_id)})
    assert [g["id"] for g in public.json()["data"]] == [item["id"]]

    await actors.use("moderator")
    hidden = await api.post(
        f"/api/v1/admin/content/gallery/{item['id']}/hide",
        json={"reason": "Foto memuat wajah anak"},
        headers=csrf(api),
    )
    assert hidden.json()["data"]["status"] == "hidden"
    api.cookies.clear()
    public = await api.get("/api/v1/public/gallery", params={"mosque_id": str(mosque_id)})
    assert public.json()["data"] == []

    await actors.use("pengurus")
    own = (await api.get(f"/api/v1/mosques/{mosque_id}/gallery")).json()["data"]
    assert own[0]["hidden_reason"] == "Foto memuat wajah anak"
    removed = await api.delete(
        f"/api/v1/mosques/{mosque_id}/gallery/{item['id']}", headers=csrf(api)
    )
    assert removed.status_code == 204
    assert not any(k.startswith("public-media/gallery/") for k in storage.objects)

    document = await api.post(
        f"/api/v1/mosques/{mosque_id}/documents",
        params={"document_type": "takmir_decree", "filename": "../../SK Takmir.pdf"},
        content=PDF,
        headers={**csrf(api), "content-type": "application/pdf"},
    )
    assert document.status_code == 201, document.text
    doc = document.json()["data"]
    assert doc["original_filename"] == "SK Takmir.pdf"
    assert doc["review_status"] == "pending"
    assert doc["scan_status"] == "pending"
    unscanned = await api.post(
        f"/api/v1/mosques/{mosque_id}/documents/{doc['id']}/download", headers=csrf(api)
    )
    assert unscanned.status_code == 409  # never signed before the malware scan
    assert world.fetch(
        "select count(*) from integration.outbox_events"
        " where event_type = 'mosque.document.scan_requested' and aggregate_id = %s",
        (doc["id"],),
    ) == [(1,)]
    # The scan worker's clean verdict is what makes the file downloadable.
    world.execute(
        "select mosque.settle_document_scan(%s, 'clean')",
        (doc["id"],),
    )
    link = await api.post(
        f"/api/v1/mosques/{mosque_id}/documents/{doc['id']}/download", headers=csrf(api)
    )
    assert link.status_code == 200, link.text
    assert "/object/sign/mosque-documents/" in link.json()["data"]["url"]

    await actors.use("lain")
    outsider_list = await api.get(f"/api/v1/mosques/{mosque_id}/documents")
    assert outsider_list.status_code == 404 or outsider_list.json()["data"] == []
    outsider_link = await api.post(
        f"/api/v1/mosques/{mosque_id}/documents/{doc['id']}/download", headers=csrf(api)
    )
    assert outsider_link.status_code == 404
